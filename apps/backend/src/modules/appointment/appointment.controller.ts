import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  Param,
  Req,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { AppointmentService } from './appointment.service';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { SkipResourceCheck } from '../../common/skip-resource-check.decorator';
import type { AppointmentConfigJSON } from '../workflow-builder/workflow-config-resolver';

interface AuthReq {
  user?: { userId?: number | bigint; roleId?: number; role?: { id?: number }; tenantId?: number };
}

@SkipResourceCheck()
@Controller('appointment')
@UseGuards(JwtGuard)
export class AppointmentController {
  constructor(private readonly service: AppointmentService) {}

  /**
   * GET /appointment/slots?serviceId=X&processCode=Y&date=YYYY-MM-DD&config=<base64JSON>
   * Returns available slots for a given date using the appointment config.
   */
  @Get('slots')
  async getSlots(
    @Query('serviceId') serviceId: string,
    @Query('processCode') processCode: string,
    @Query('date') date: string,
    @Query('config') configBase64: string,
  ) {
    if (!serviceId || !date || !configBase64) {
      throw new BadRequestException('serviceId, date, and config are required');
    }

    let config: AppointmentConfigJSON;
    try {
      config = JSON.parse(Buffer.from(configBase64, 'base64').toString('utf-8'));
    } catch {
      throw new BadRequestException('Invalid config parameter');
    }

    return this.service.getAvailableSlots(serviceId, processCode || '', date, config);
  }

  /**
   * POST /appointment/book
   * Book an appointment slot.
   */
  @Post('book')
  async book(@Req() req: AuthReq, @Body() body: any) {
    const userId = BigInt(req.user?.userId || 0);
    const tenantId = Number(req.user?.tenantId || 0);

    if (!body.submissionId || !body.serviceId || !body.appointmentDate || !body.startTime || !body.endTime) {
      throw new BadRequestException('submissionId, serviceId, appointmentDate, startTime, and endTime are required');
    }

    const result = await this.service.book({
      tenantId,
      submissionId: Number(body.submissionId),
      serviceId: body.serviceId,
      departmentId: body.departmentId ? Number(body.departmentId) : undefined,
      processCode: body.processCode,
      appointmentDate: body.appointmentDate,
      startTime: body.startTime,
      endTime: body.endTime,
      venue: body.venue,
      remarks: body.remarks,
      bookedBy: userId,
      applicantName: body.applicantName,
      unitName: body.unitName,
      maxPerSlot: Number(body.maxPerSlot || 5),
    });

    return { success: true, appointment: result };
  }

  /**
   * POST /appointment/cancel
   */
  @Post('cancel')
  async cancel(@Req() req: AuthReq, @Body() body: { appointmentId: number }) {
    const userId = BigInt(req.user?.userId || 0);
    if (!body.appointmentId) throw new BadRequestException('appointmentId is required');
    const result = await this.service.cancel(body.appointmentId, userId);
    return { success: true, appointment: result };
  }

  /**
   * GET /appointment/:submissionId
   * Get current active appointment(s) for a submission.
   */
  @Get(':submissionId')
  async getForSubmission(@Param('submissionId') submissionId: string) {
    const id = Number(submissionId);
    if (!id) throw new BadRequestException('Invalid submissionId');
    return this.service.getForSubmission(id);
  }

  /**
   * POST /appointment/request-reschedule
   * Applicant requests a reschedule.
   */
  @Post('request-reschedule')
  async requestReschedule(@Body() body: { appointmentId: number; reason?: string }) {
    if (!body.appointmentId) throw new BadRequestException('appointmentId is required');
    const result = await this.service.requestReschedule(body.appointmentId, body.reason);
    return { success: true, appointment: result };
  }

  /**
   * POST /appointment/accept
   * Applicant accepts the appointment.
   */
  @Post('accept')
  async accept(@Body() body: { appointmentId: number }) {
    if (!body.appointmentId) throw new BadRequestException('appointmentId is required');
    const result = await this.service.accept(body.appointmentId);
    return { success: true, appointment: result };
  }

  /**
   * POST /appointment/complete
   * Officer marks the appointment as completed.
   */
  @Post('complete')
  async complete(@Body() body: { appointmentId: number }) {
    if (!body.appointmentId) throw new BadRequestException('appointmentId is required');
    const result = await this.service.complete(body.appointmentId);
    return { success: true, appointment: result };
  }
}
