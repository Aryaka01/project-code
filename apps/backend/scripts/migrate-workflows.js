"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function migrate() {
    console.log('🚀 Starting Workflow Data Migration...');
    const legacyDefs = await prisma.workflowDefinition.findMany({
        include: {
            processes: {
                include: {
                    actions: {
                        include: {
                            transitions: true
                        }
                    },
                    fieldPermissions: true,
                    forkBranches: true,
                    forkJoinsAsFork: true,
                    forkJoinsAsJoin: true
                }
            },
            forkJoins: {
                include: {
                    branches: true
                }
            }
        }
    });
    console.log(`📦 Found ${legacyDefs.length} legacy definitions to migrate.`);
    const migrationStats = {
        processed: 0,
        successful: 0,
        failed: 0,
        runtimeUpdated: 0
    };
    for (const def of legacyDefs) {
        try {
            console.log(`\n🔄 Migrating: ${def.name} (ID: ${def.id}, Code: ${def.code})...`);
            const processIdToCode = new Map();
            def.processes.forEach(p => processIdToCode.set(p.id, p.processCode));
            const processesJSON = def.processes.map(p => {
                const actionsJSON = p.actions.map(a => {
                    const transitionsJSON = a.transitions.map(t => ({
                        targetProcessCode: processIdToCode.get(t.targetProcessId) || `LEGACY_ID_${t.targetProcessId}`,
                        label: t.label || undefined,
                        priority: t.priority,
                        conditionJson: t.conditionJson,
                        conditionLabel: t.conditionLabel || undefined
                    }));
                    return {
                        actionCode: a.actionCode,
                        actionLabel: a.actionLabel,
                        requiresComment: a.requiresComment,
                        requiresDocument: a.requiresDocument,
                        requiresReason: a.requiresReason,
                        displayOrder: a.displayOrder,
                        transitions: transitionsJSON
                    };
                });
                let forkJoinMetadata = null;
                if (p.nodeType === 'FORK') {
                    const fj = def.forkJoins.find(f => f.forkProcessId === p.id);
                    if (fj) {
                        forkJoinMetadata = {
                            type: 'FORK',
                            partnerProcessCode: processIdToCode.get(fj.joinProcessId) || 'UNKNOWN',
                            branchProcessCodes: fj.branches.map(b => processIdToCode.get(b.branchProcessId) || 'UNKNOWN'),
                        };
                    }
                }
                else if (p.nodeType === 'JOIN') {
                    const fj = def.forkJoins.find(f => f.joinProcessId === p.id);
                    if (fj) {
                        forkJoinMetadata = {
                            type: 'JOIN',
                            partnerProcessCode: processIdToCode.get(fj.forkProcessId) || 'UNKNOWN',
                            joinStrategy: fj.joinStrategy || 'ALL',
                        };
                    }
                }
                return {
                    processCode: p.processCode,
                    stepOrder: p.stepOrder,
                    name: p.name,
                    nodeType: p.nodeType,
                    assigneeType: p.assigneeType,
                    roleId: p.roleId,
                    userId: p.userId,
                    formTypeId: p.formTypeId,
                    slaHours: p.slaHours,
                    slaBreachAction: p.slaBreachAction,
                    canVerifyDocument: p.canVerifyDocument,
                    canRevertToApplicant: p.canRevertToApplicant,
                    positionX: p.positionX,
                    positionY: p.positionY,
                    actions: actionsJSON,
                    forkJoinMetadata
                };
            });
            const fieldPermissionsJSON = def.processes.flatMap(p => p.fieldPermissions.map(fp => ({
                processCode: p.processCode,
                fieldId: fp.fieldId,
                roleId: fp.roleId,
                permission: fp.permission
            })));
            const configuration = {
                processes: processesJSON,
                fieldPermissions: fieldPermissionsJSON
            };
            const newConfig = await prisma.workflowConfiguration.upsert({
                where: {
                    tenantId_departmentId_code_version: {
                        tenantId: def.tenantId,
                        departmentId: def.departmentId,
                        code: def.code,
                        version: def.version
                    }
                },
                update: {
                    configuration: configuration,
                    status: def.status,
                    updatedBy: def.updatedBy,
                    name: def.name,
                    description: def.description
                },
                create: {
                    tenantId: def.tenantId,
                    departmentId: def.departmentId,
                    subDepartmentId: def.subDepartmentId,
                    serviceId: def.serviceId,
                    projectId: def.projectId,
                    moduleId: def.moduleId,
                    code: def.code,
                    name: def.name,
                    description: def.description,
                    version: def.version,
                    status: def.status,
                    createdBy: def.createdBy,
                    updatedBy: def.updatedBy,
                    configuration: configuration
                }
            });
            console.log(`  ✅ Successfully migrated to WorkflowConfiguration ID: ${newConfig.id}`);
            migrationStats.successful++;
            const updateResult = await prisma.tWorkflowForwardLevel.updateMany({
                where: { workflowDefId: def.id },
                data: { configId: newConfig.id }
            });
            if (updateResult.count > 0) {
                console.log(`  🔗 Linked ${updateResult.count} active workflow instances.`);
                migrationStats.runtimeUpdated += updateResult.count;
            }
        }
        catch (error) {
            console.error(`  ❌ Failed to migrate ${def.code}:`, error);
            migrationStats.failed++;
        }
        migrationStats.processed++;
    }
    console.log('\n==========================================================');
    console.log('🏁 MIGRATION COMPLETE');
    console.log('==========================================================');
    console.log(`Total Definitions: ${migrationStats.processed}`);
    console.log(`Successful:        ${migrationStats.successful}`);
    console.log(`Failed:            ${migrationStats.failed}`);
    console.log(`Instances Linked:  ${migrationStats.runtimeUpdated}`);
    console.log('==========================================================\n');
}
main().catch(err => {
    console.error('Fatal Migration Error:', err);
    process.exit(1);
});
async function main() {
    await migrate();
    await prisma.$disconnect();
}
//# sourceMappingURL=migrate-workflows.js.map