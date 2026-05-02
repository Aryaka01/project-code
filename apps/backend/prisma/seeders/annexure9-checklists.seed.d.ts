interface ChecklistTemplate {
    serviceName: string;
    serviceId?: number;
    version: string;
    items: {
        title: string;
        description?: string;
        type: string;
        isMandatory: boolean;
        riskIndicator?: string;
        validationRules?: Record<string, any>;
    }[];
}
declare const annexure9Templates: ChecklistTemplate[];
declare function seedAnnexure9Checklists(): Promise<void>;
export { seedAnnexure9Checklists, annexure9Templates };
