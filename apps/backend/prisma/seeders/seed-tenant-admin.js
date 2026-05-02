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
    const roleId = 202;
    const email = 'admin.tenant6@example.com';
    const password = 'admin@123';
    console.log(`🚀 Starting seeding for Tenant Admin (Tenant: ${tenantId}, Role: ${roleId})...`);
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) {
        console.error(`❌ Tenant with ID ${tenantId} not found.`);
        return;
    }
    console.log(`✅ Found Tenant: ${tenant.name} (Slug: ${tenant.slug})`);
    const role = await prisma.roles.findUnique({ where: { id: roleId } });
    if (!role) {
        console.error(`❌ Role with ID ${roleId} not found.`);
        return;
    }
    console.log(`✅ Found Role: ${role.name}`);
    const passwordHash = await bcrypt.hash(password, 10);
    let user = await prisma.users.findFirst({ where: { email } });
    if (user) {
        user = await prisma.users.update({
            where: { id: user.id },
            data: {
                tenant_id: tenantId,
                role_id: roleId,
                user_type: 'DEPARTMENT',
                password_hash: passwordHash,
                password_algo: 'bcrypt',
                is_email_verified: 1,
                is_active: true,
            },
        });
        console.log(`✅ User ${email} (ID: ${user.id}) updated.`);
    }
    else {
        user = await prisma.users.create({
            data: {
                email,
                tenant_id: tenantId,
                role_id: roleId,
                user_type: 'DEPARTMENT',
                password_hash: passwordHash,
                password_algo: 'bcrypt',
                is_email_verified: 1,
                is_active: true,
            },
        });
        console.log(`✅ User ${email} (ID: ${user.id}) created.`);
    }
    await prisma.department_users.upsert({
        where: { user_id: user.id },
        update: {
            full_name: `${tenant.name} Admin`,
            email: email,
            dept_id: 1,
            status: 1,
        },
        create: {
            user_id: user.id,
            full_name: `${tenant.name} Admin`,
            email: email,
            dept_id: 1,
            status: 1,
        },
    });
    console.log(`✅ Department user profile created/updated.`);
    const assignment = await prisma.userRoleAssignment.findFirst({
        where: {
            user_id: user.id,
            role_id: roleId,
            tenant_id: tenantId,
        },
    });
    if (!assignment) {
        const newAssignment = await prisma.userRoleAssignment.create({
            data: {
                user_id: user.id,
                role_id: roleId,
                tenant_id: tenantId,
                valid_from: new Date(),
                is_active: true,
                remarks: `Auto-generated Tenant Admin for ${tenant.name}`,
            },
        });
        const identifier = `ASG-${newAssignment.id}-${role.name.replace(/\s+/g, '_')}-TENANT-${tenantId}`;
        await prisma.userRoleAssignment.update({
            where: { id: newAssignment.id },
            data: { assignment_identifier: identifier },
        });
        console.log(`✅ Role assignment created (ID: ${newAssignment.id}, Identifier: ${identifier}).`);
    }
    else {
        console.log(`ℹ️ Role assignment already exists.`);
    }
    console.log('🎉 Seeding completed successfully!');
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed-tenant-admin.js.map