"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const cis_inspections_seed_1 = require("./prisma/seeds/cis-inspections.seed");
const prisma = new client_1.PrismaClient();
async function runSingleSeed() {
    console.log('Running only seedCISInspections...');
    await (0, cis_inspections_seed_1.seedCISInspections)(prisma);
    console.log('Done.');
    await prisma.$disconnect();
}
runSingleSeed().catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
});
//# sourceMappingURL=run-cis-seed.js.map