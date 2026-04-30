"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedRoleResources = seedRoleResources;
const bo_workflow_config_data_1 = require("./data/bo_workflow_config.data");
const getWorkflowRoleIds = () => {
    const roleIds = new Set();
    bo_workflow_config_data_1.bo_workflow_config
        .filter((row) => row.service_id === '943.0')
        .forEach((row) => {
        ['current_role_id', 'next_role_id', 'approver_id', 'forward_role_id', 'revert_role_id']
            .forEach((key) => {
            const value = Number(row[key] || 0);
            if (Number.isFinite(value) && value > 0)
                roleIds.add(value);
        });
    });
    return Array.from(roleIds);
};
async function seedRoleResources(prisma) {
    console.log('Seeding role resources...');
    const adminRole = await prisma.roles.findFirst({ where: { name: 'admin' } });
    const investorRole = await prisma.roles.findFirst({ where: { name: 'investor' } });
    const departmentRole = await prisma.roles.findFirst({ where: { name: 'department_user' } });
    const jdRole = await prisma.roles.findFirst({ where: { name: 'Joint_Director' } });
    const inspectorRole = await prisma.roles.findFirst({ where: { name: 'Inspector' } });
    if (!adminRole) {
        console.warn('Admin role not found. Skipping role_resources seeding for Admin.');
        return;
    }
    const resources = await prisma.resources.findMany();
    const resourceMap = new Map(resources.map((r) => [r.code, r.id]));
    const adminResources = resources.map((r) => r.code);
    const investorResources = [
        'INVESTOR_DASHBOARD',
        'MASTER_DOCUMENT_TYPES_READ',
        'MASTER_ISSUERS_READ',
        'MASTER_DEPARTMENTS_READ',
        'MASTER_DOCUMENT_MASTERS_READ',
        'INVESTOR_DOCUMENTS',
        'INVESTOR_DEPARTMENTAL_SERVICES_APPLY',
    ];
    const departmentResources = ['DEPARTMENT_DASHBOARD', 'INSPECTOR_DASHBOARD'];
    const jdResources = ['JD_PORTAL', 'DEPARTMENT_DASHBOARD'];
    const inspectorResources = ['INSPECTOR_DASHBOARD', 'DEPARTMENT_DASHBOARD'];
    const assign = async (roleId, codes) => {
        for (const code of codes) {
            const resourceId = resourceMap.get(code);
            if (resourceId) {
                await prisma.roleResource.upsert({
                    where: {
                        role_id_resource_id: {
                            role_id: roleId,
                            resource_id: resourceId,
                        },
                    },
                    update: {},
                    create: {
                        role_id: roleId,
                        resource_id: resourceId,
                    },
                });
            }
        }
    };
    await assign(adminRole.id, adminResources);
    if (investorRole) {
        await assign(investorRole.id, investorResources);
    }
    if (departmentRole) {
        await assign(departmentRole.id, departmentResources);
    }
    if (jdRole) {
        await assign(jdRole.id, jdResources);
    }
    if (inspectorRole) {
        await assign(inspectorRole.id, inspectorResources);
    }
    const workflowRoleIds = getWorkflowRoleIds();
    for (const roleId of workflowRoleIds) {
        if (!Number.isFinite(roleId) || roleId <= 0)
            continue;
        await assign(roleId, ['DEPARTMENT_DASHBOARD']);
    }
    console.log('Role resources seeded successfully.');
}
//# sourceMappingURL=role-resources.seed.js.map