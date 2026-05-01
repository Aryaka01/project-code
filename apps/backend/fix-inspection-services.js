"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    try {
        const inspections = await prisma.inspectionTransaction.findMany({
            include: { service: true, applicationSubmission: true }
        });
        console.log("Found", inspections.length, "inspections.");
        inspections.forEach(insp => {
            console.log(`Insp ID: ${insp.id}, AppSubDept: ${insp.applicationSubmission?.deptId}, ServiceID: ${insp.serviceId}, ServiceDept: ${insp.service?.department_id}`);
        });
        const labourService = await prisma.service.findFirst({
            where: { department_id: 9 }
        });
        if (labourService) {
            console.log(`Found Labour service: ${labourService.id} - ${labourService.service_name}`);
            const updated = await prisma.inspectionTransaction.updateMany({
                where: { applicationSubmission: { deptId: 9 } },
                data: { serviceId: labourService.id }
            });
            console.log(`Updated ${updated.count} inspections to Labour service (${labourService.id}).`);
        }
        else {
            console.log("No service found for Labour department (dept_id = 9).");
        }
    }
    catch (error) {
        console.error("Error:", error);
    }
    finally {
        await prisma.$disconnect();
    }
}
main();
//# sourceMappingURL=fix-inspection-services.js.map