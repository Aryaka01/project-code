"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const role_resources_seed_1 = require("./seeds/role-resources.seed");
const prisma = new client_1.PrismaClient();
(0, role_resources_seed_1.seedRoleResources)(prisma)
    .then(() => console.log('Role resources seeded.'))
    .catch(e => console.error(e))
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=run-role-resources.js.map