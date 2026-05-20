import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { AppointmentConfigJSON } from '../workflow-builder/workflow-config-resolver';

export interface SlotInfo {
  startTime: string;
  endTime: string;
  booked: number;
  capacity: number;
  available: number;
}

@Injectable()
export class AppointmentService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Generate all time slots for a given date from the appointment config,
   * then subtract already-booked counts.
   */
  async getAvailableSlots(
    serviceId: string,
    processCode: string,
    date: string, // YYYY-MM-DD
    config: AppointmentConfigJSON,
  ): Promise<SlotInfo[]> {
    const { startTime, endTime, slotDurationMinutes, maxPerSlot } = config;

    // Generate all slots
    const allSlots: { start: string; end: string }[] = [];
    let [h, m] = startTime.split(':').map(Number);
    const [endH, endM] = endTime.split(':').map(Number);
    const endMinutes = endH * 60 + endM;

    while (h * 60 + m + slotDurationMinutes <= endMinutes) {
      const slotStart = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      m += slotDurationMinutes;
      if (m >= 60) { h += Math.floor(m / 60); m = m % 60; }
      const slotEnd = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      allSlots.push({ start: slotStart, end: slotEnd });
    }

    // Count booked appointments per slot
    const dateObj = new Date(date + 'T00:00:00');
    const booked = await this.prisma.appointment.groupBy({
      by: ['startTime'],
      where: {
        serviceId,
        appointmentDate: dateObj,
        status: 'BOOKED',
      },
      _count: { id: true },
    });

    const bookedMap = new Map(booked.map((b) => [b.startTime, b._count.id]));

    return allSlots.map((slot) => {
      const count = bookedMap.get(slot.start) || 0;
      return {
        startTime: slot.start,
        endTime: slot.end,
        booked: count,
        capacity: maxPerSlot,
        available: Math.max(0, maxPerSlot - count),
      };
    });
  }

  /**
   * Book an appointment slot. Uses a transaction to atomically check capacity.
   */
  async book(params: {
    tenantId: number;
    submissionId: number;
    serviceId: string;
    departmentId?: number;
    processCode?: string;
    appointmentDate: string; // YYYY-MM-DD
    startTime: string;
    endTime: string;
    venue?: string;
    remarks?: string;
    bookedBy: bigint;
    applicantName?: string;
    unitName?: string;
    maxPerSlot: number;
  }) {
    const {
      tenantId, submissionId, serviceId, departmentId, processCode,
      appointmentDate, startTime, endTime, venue, remarks,
      bookedBy, applicantName, unitName, maxPerSlot,
    } = params;

    const dateObj = new Date(appointmentDate + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (dateObj < today) {
      throw new BadRequestException('Cannot book appointments in the past');
    }

    return this.prisma.$transaction(async (tx) => {
      // Atomically count current bookings for this slot
      const count = await tx.appointment.count({
        where: {
          serviceId,
          appointmentDate: dateObj,
          startTime,
          status: 'BOOKED',
        },
      });

      if (count >= maxPerSlot) {
        throw new BadRequestException('This slot is full. Please choose another time.');
      }

      // Cancel any existing BOOKED appointment for this submission + processCode
      await tx.appointment.updateMany({
        where: {
          submissionId: BigInt(submissionId),
          processCode: processCode || undefined,
          status: 'BOOKED',
        },
        data: {
          status: 'RESCHEDULED',
          cancelledAt: new Date(),
          cancelledBy: bookedBy,
        },
      });

      return tx.appointment.create({
        data: {
          tenantId,
          submissionId: BigInt(submissionId),
          serviceId,
          departmentId,
          processCode,
          appointmentDate: dateObj,
          startTime,
          endTime,
          venue,
          remarks,
          bookedBy,
          applicantName,
          unitName,
        },
      });
    });
  }

  /**
   * Cancel an appointment.
   */
  async cancel(appointmentId: number, cancelledBy: bigint) {
    const existing = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
    });
    if (!existing || existing.status !== 'BOOKED') {
      throw new BadRequestException('Appointment not found or already cancelled');
    }

    return this.prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancelledBy,
      },
    });
  }

  /**
   * Get the current active (BOOKED) appointment(s) for a submission.
   */
  async getForSubmission(submissionId: number) {
    return this.prisma.appointment.findMany({
      where: {
        submissionId: BigInt(submissionId),
        status: 'BOOKED',
      },
      orderBy: { appointmentDate: 'asc' },
    });
  }

  /**
   * Auto-cancel all BOOKED appointments for a submission (e.g., on REJECT/END).
   */
  async autoCancelForSubmission(submissionId: number, cancelledBy: bigint) {
    return this.prisma.appointment.updateMany({
      where: {
        submissionId: BigInt(submissionId),
        status: { in: ['BOOKED', 'ACCEPTED', 'RESCHEDULE_REQUESTED'] },
      },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancelledBy,
      },
    });
  }

  /**
   * Applicant requests a reschedule of their appointment.
   */
  async requestReschedule(appointmentId: number, reason?: string) {
    const existing = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
    });
    if (!existing || (existing.status !== 'BOOKED' && existing.status !== 'ACCEPTED')) {
      throw new BadRequestException('Appointment not found or not in a reschedulable state');
    }

    return this.prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: 'RESCHEDULE_REQUESTED',
        remarks: reason
          ? `${existing.remarks ? existing.remarks + '\n' : ''}[Reschedule Request] ${reason}`
          : existing.remarks,
      },
    });
  }

  /**
   * Applicant accepts their appointment.
   */
  async accept(appointmentId: number) {
    const existing = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
    });
    if (!existing || existing.status !== 'BOOKED') {
      throw new BadRequestException('Appointment not found or not in a bookable state');
    }

    return this.prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: 'ACCEPTED',
      },
    });
  }

  /**
   * Officer marks the appointment as completed.
   */
  async complete(appointmentId: number) {
    const existing = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
    });
    if (!existing || (existing.status !== 'BOOKED' && existing.status !== 'ACCEPTED')) {
      throw new BadRequestException('Appointment not found or not in a completable state');
    }

    return this.prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: 'COMPLETED',
      },
    });
  }
}
