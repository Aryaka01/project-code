"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    const columns = await prisma.$queryRaw `
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = 'permissions';
    `;
    console.log(JSON.stringify(columns, null, 2));
}
main().finally(() => prisma.$disconnect());
//# sourceMappingURL=inspect-permissions-table.js.map