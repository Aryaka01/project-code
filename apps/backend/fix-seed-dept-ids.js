"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    try {
        console.log("Updating department_users from dept_id 1 to 9...");
        const deptUsers = await prisma.department_users.updateMany({
            where: { dept_id: 1, full_name: { not: 'Directorate of Industries' } },
            data: { dept_id: 9 }
        });
        console.log(`Updated ${deptUsers.count} department users.`);
        console.log("Updating ApplicationSubmissions from deptId 1 to 9...");
        const submissions = await prisma.applicationSubmission.updateMany({
            where: { deptId: 1 },
            data: { deptId: 9 }
        });
        console.log(`Updated ${submissions.count} submissions.`);
    }
    catch (error) {
        console.error("Error updating records:", error);
    }
    finally {
        await prisma.$disconnect();
    }
}
main();
//# sourceMappingURL=fix-seed-dept-ids.js.map