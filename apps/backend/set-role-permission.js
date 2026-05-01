"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    const ROLE_ID = 219;
    const PERMISSION_VALUE = 'Investor';
    console.log(`🚀 Setting role_permission for Role ID ${ROLE_ID} to "${PERMISSION_VALUE}"...`);
    try {
        await prisma.$executeRawUnsafe(`
            UPDATE roles 
            SET role_permission = $1 
            WHERE id = $2
        `, PERMISSION_VALUE, ROLE_ID);
        console.log(`✅ Successfully updated 'role_permission' column via raw SQL.`);
    }
    catch (e) {
        if (e.message.includes('column "role_permission" does not exist')) {
            console.log(`ℹ️ Column 'role_permission' does not exist. Attempting alternative...`);
            try {
                await prisma.$executeRawUnsafe(`
                    UPDATE roles 
                    SET role_type = $1 
                    WHERE id = $2
                `, PERMISSION_VALUE, ROLE_ID);
                console.log(`✅ Successfully updated 'role_type' column instead.`);
            }
            catch (e2) {
                console.error(`❌ Could not find a suitable column to update.`);
                console.error(`Original Error: ${e.message}`);
                console.error(`Second Error: ${e2.message}`);
            }
        }
        else {
            console.error(`❌ Unexpected error: ${e.message}`);
        }
    }
}
main()
    .catch(e => console.error(e))
    .finally(() => prisma.$disconnect());
//# sourceMappingURL=set-role-permission.js.map