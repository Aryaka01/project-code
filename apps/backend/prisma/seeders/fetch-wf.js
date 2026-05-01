"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    const serviceId = '12222.0';
    const wf = await prisma.workflowDefinition.findFirst({
        where: { serviceId },
        include: {
            processes: {
                include: {
                    actions: {
                        include: {
                            transitions: true
                        }
                    },
                    outgoingTransitions: true,
                    incomingTransitions: true,
                }
            }
        }
    });
    if (!wf) {
        console.log(`No workflow found for serviceId: ${serviceId}`);
        return;
    }
    console.log(JSON.stringify(wf, (key, value) => typeof value === 'bigint' ? value.toString() : value, 2));
}
main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
//# sourceMappingURL=fetch-wf.js.map