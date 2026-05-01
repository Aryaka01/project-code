"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    const roleId = 213;
    const resourceCode = 'INVESTOR_DEPARTMENTAL_SERVICES_APPLY';
    console.log(`🚀 Granting access for role ${roleId} to resource ${resourceCode}...`);
    const resource = await prisma.resources.findUnique({
        where: { code: resourceCode }
    });
    if (!resource) {
        console.error(`❌ Resource with code "${resourceCode}" not found.`);
        return;
    }
    console.log(`✅ Found resource: ${resource.name} (ID: ${resource.id})`);
    try {
        await prisma.roleResource.upsert({
            where: {
                role_id_resource_id: {
                    role_id: roleId,
                    resource_id: resource.id,
                },
            },
            update: {},
            create: {
                role_id: roleId,
                resource_id: resource.id,
            },
        });
        console.log(`✅ Access granted successfully for role ${roleId}.`);
    }
    catch (error) {
        console.error(`❌ Error granting access:`, error.message);
    }
    console.log('🎉 Done!');
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=grant-role-access.js.map