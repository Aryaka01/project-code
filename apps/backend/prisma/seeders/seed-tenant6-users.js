"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcrypt = __importStar(require("bcrypt"));
const prisma = new client_1.PrismaClient();
async function main() {
    const tenantId = 6;
    const password = 'password@123';
    console.log(`🚀 Starting seeding for Tenant Users (Tenant ID: ${tenantId})...`);
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) {
        console.error(`❌ Tenant with ID ${tenantId} not found.`);
        return;
    }
    console.log(`✅ Found Tenant: ${tenant.name} (Slug: ${tenant.slug})`);
    const roles = await prisma.roles.findMany({
        where: { tenant_id: tenantId },
    });
    if (!roles.length) {
        console.log(`ℹ️ No roles found for Tenant ID ${tenantId}.`);
        return;
    }
    console.log(`✅ Found ${roles.length} roles for Tenant ${tenantId}.`);
    const passwordHash = await bcrypt.hash(password, 10);
    for (const role of roles) {
        console.log(`\n--- Processing Role: ${role.name} (ID: ${role.id}) ---`);
        const existingAssignment = await prisma.userRoleAssignment.findFirst({
            where: {
                role_id: role.id,
                tenant_id: tenantId,
                is_active: true,
            },
            include: {
                user: true,
            },
        });
        if (existingAssignment && existingAssignment.user) {
            console.log(`ℹ️ User already exists for role "${role.name}": ${existingAssignment.user.email} (User ID: ${existingAssignment.user.id})`);
            continue;
        }
        const safeRoleName = role.name.toLowerCase().replace(/[^a-z0-9]/g, '_');
        let email = `${safeRoleName}.t${tenantId}@example.com`;
        let counter = 1;
        let emailExists = await prisma.users.findFirst({ where: { email } });
        while (emailExists) {
            email = `${safeRoleName}${counter}.t${tenantId}@example.com`;
            emailExists = await prisma.users.findFirst({ where: { email } });
            counter++;
        }
        console.log(`Creating new user for role "${role.name}" with email: ${email}`);
        const user = await prisma.users.create({
            data: {
                email,
                tenant_id: tenantId,
                role_id: role.id,
                user_type: 'DEPARTMENT',
                password_hash: passwordHash,
                password_algo: 'bcrypt',
                is_email_verified: 1,
                is_active: true,
            },
        });
        console.log(`✅ User ${email} (ID: ${user.id}) created.`);
        await prisma.department_users.create({
            data: {
                user_id: user.id,
                full_name: `${role.name} User`,
                email: email,
                dept_id: 1,
                status: 1,
            },
        });
        console.log(`✅ Department user profile created.`);
        const newAssignment = await prisma.userRoleAssignment.create({
            data: {
                user_id: user.id,
                role_id: role.id,
                tenant_id: tenantId,
                valid_from: new Date(),
                is_active: true,
                remarks: `Auto-generated user for role ${role.name} in Tenant ${tenantId}`,
            },
        });
        const identifier = `ASG-${newAssignment.id}-${role.name.replace(/\s+/g, '_')}-TENANT-${tenantId}`;
        await prisma.userRoleAssignment.update({
            where: { id: newAssignment.id },
            data: { assignment_identifier: identifier },
        });
        console.log(`✅ Role assignment created (ID: ${newAssignment.id}, Identifier: ${identifier}).`);
    }
    console.log('\n🎉 Seeding completed successfully!');
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed-tenant6-users.js.map