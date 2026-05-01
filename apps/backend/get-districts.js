"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    const districts = await prisma.district.findMany({
        take: 5
    });
    console.log(districts);
}
main().finally(() => prisma.$disconnect());
//# sourceMappingURL=get-districts.js.map