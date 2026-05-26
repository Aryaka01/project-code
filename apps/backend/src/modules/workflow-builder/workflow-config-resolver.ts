import { ProcessNodeType, AssigneeType, SlaBreach } from '@prisma/client';

export interface WorkflowTransitionJSON {
  targetProcessCode: string;
  label?: string;
  priority: number;
  conditionJson?: any;
  conditionLabel?: string;
}

export interface WorkflowActionJSON {
  actionCode: string;
  actionLabel: string;
  requiresComment: boolean;
  requiresDocument: boolean;
  requiresReason: boolean;
  displayOrder: number;
  transitions: WorkflowTransitionJSON[];
  payload?: any;
}

export interface ForkJoinMetadata {
  type: 'FORK' | 'JOIN';
  partnerProcessCode: string; // The matching JOIN for a FORK, or matching FORK for a JOIN
  joinStrategy?: 'ALL' | 'ANY';
  branchProcessCodes?: string[]; // For FORK: processes that start parallel branches
}

export interface AppointmentConfigJSON {
  startTime: string;          // e.g., "09:00"
  endTime: string;            // e.g., "17:00"
  slotDurationMinutes: number; // e.g., 30
  maxPerSlot: number;          // e.g., 3
  workingDays: number[];       // e.g., [1,2,3,4,5] (Mon-Fri, ISO weekday)
  defaultVenue?: string;       // Pre-filled venue
  appointmentFields?: string[]; // Form field codes to show in appointment section
  popupMessage?: string;       // Message shown to applicant in appointment popup
}

export interface WorkflowProcessJSON {
  processCode: string;
  stepOrder: number;
  name: string;
  nodeType: ProcessNodeType;
  assigneeType: AssigneeType;
  roleId?: number | null;
  roleName?: string | null;
  userId?: bigint | null;
  formTypeId?: number | null;
  slaHours: number;
  slaBreachAction: SlaBreach;
  slaBreachPercentage?: number | null;
  canVerifyDocument: boolean;
  canRevertToApplicant: boolean;
  allowPaymentDemand: boolean;
  requiresAppointment?: boolean;
  appointmentConfig?: AppointmentConfigJSON | null;
  /**
   * List of processCodes whose submitted form data should be shown to this step's officer.
   * Empty array = don't show any previous forms. Each entry is a processCode (e.g. 'P_001').
   * @backward-compat: boolean `true` treated as "show all" for old configs.
   */
  showPreviousRoleForms?: string[] | boolean;
  challanRules?: any[];
  positionX: number;
  positionY: number;
  actions: WorkflowActionJSON[];
  forkJoinMetadata?: ForkJoinMetadata | null;
}

export interface WorkflowFieldPermissionJSON {
  processCode: string;
  fieldId: number;
  roleId?: number | null;
  permission: string; // EDITABLE, READ_ONLY, HIDDEN
}

export interface WorkflowConfigJSON {
  processes: WorkflowProcessJSON[];
  fieldPermissions: WorkflowFieldPermissionJSON[];
}

export class WorkflowConfigResolver {
  constructor(private readonly config: WorkflowConfigJSON) {}

  /**
   * Get a process by its unique code
   */
  getProcessByCode(code: string): WorkflowProcessJSON | null {
    return this.config.processes.find((p) => p.processCode === code) || null;
  }

  /**
   * Get the START node of the workflow
   */
  getStartProcess(): WorkflowProcessJSON | null {
    return this.config.processes.find((p) => p.nodeType === 'START') || null;
  }

  /**
   * Get all END nodes of the workflow
   */
  getEndProcesses(): WorkflowProcessJSON[] {
    return this.config.processes.filter((p) => p.nodeType === 'END');
  }

  /**
   * Get actions permitted for a specific process
   */
  getActionsForProcess(processCode: string): WorkflowActionJSON[] {
    const process = this.getProcessByCode(processCode);
    return process ? process.actions : [];
  }

  /**
   * Get transitions for a specific action within a process
   */
  getTransitionsForAction(processCode: string, actionCode: string): WorkflowTransitionJSON[] {
    const process = this.getProcessByCode(processCode);
    if (!process) return [];

    const action = process.actions.find((a) => a.actionCode === actionCode);
    return action ? action.transitions : [];
  }

  /**
   * Get field permissions for a specific process
   */
  getFieldPermissions(processCode: string): WorkflowFieldPermissionJSON[] {
    return this.config.fieldPermissions.filter((fp) => fp.processCode === processCode);
  }

  /**
   * Get field visibility/readonly sets for a specific process.
   * Returns null when no permissions are configured → show entire form (backward compatible).
   *
   * IMPORTANT: fieldPermissions is a BLOCKLIST (not allowlist).
   * - HIDDEN fields are excluded. ALL other fields (including unlisted ones) are shown.
   * - READ_ONLY fields are shown but disabled.
   * - EDITABLE fields (and any unlisted field) are shown and editable.
   */
  getFieldVisibility(processCode: string): {
    hiddenFieldIds: Set<number>;
    readonlyFieldIds: Set<number>;
  } | null {
    const perms = this.getFieldPermissions(processCode);
    if (perms.length === 0) return null;
    return {
      hiddenFieldIds: new Set(
        perms.filter((fp) => fp.permission === 'HIDDEN').map((fp) => fp.fieldId),
      ),
      readonlyFieldIds: new Set(
        perms.filter((fp) => fp.permission === 'READ_ONLY').map((fp) => fp.fieldId),
      ),
    };
  }
}
