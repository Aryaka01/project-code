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
const PASSWORD_RAW = 'password123';
const TENANT_ID = 6;
const DEPARTMENT_ID = 16;
async function main() {
    console.log('==========================================================');
    console.log(` SEEDING: RERA Officer Users (Tenant: ${TENANT_ID})`);
    console.log('==========================================================\n');
    const PASSWORD_HASH = await bcrypt.hash(PASSWORD_RAW, 10);
    console.log(`🔑 Generated fresh hash for ${PASSWORD_RAW}`);
    const userMappings = [
        { email: 'joint_director@rera.com', roleId: 244, name: 'Joint Director' },
        { email: 'technical_officer@rera.com', roleId: 229, name: 'Technical Officer' },
        { email: 'legal_officer@rera.com', roleId: 214, name: 'Legal Officer' },
        { email: 'finance_officer@rera.com', roleId: 245, name: 'Finance Officer' },
        { email: 'authority@rera.com', roleId: 233, name: 'Authority' },
    ];
    for (const mapping of userMappings) {
        console.log(`👤 Processing: ${mapping.name} (${mapping.email})`);
        let user = await prisma.users.findFirst({
            where: { email: mapping.email, tenant_id: TENANT_ID }
        });
        if (!user) {
            user = await prisma.users.create({
                data: {
                    email: mapping.email,
                    password_hash: PASSWORD_HASH,
                    password_algo: 'argon2',
                    user_type: 'DEPARTMENT',
                    is_email_verified: 1,
                    tenant_id: TENANT_ID,
                    department_id: BigInt(DEPARTMENT_ID),
                    is_active: true,
                }
            });
            console.log(`  ✅ Created user record.`);
        }
        else {
            user = await prisma.users.update({
                where: { id: user.id },
                data: {
                    password_hash: PASSWORD_HASH,
                    password_algo: 'argon2',
                    user_type: 'DEPARTMENT',
                    is_email_verified: 1,
                    is_active: true,
                    deleted_at: null
                }
            });
            console.log(`  🔄 Updated existing user record.`);
        }
        const existingAssignment = await prisma.userRoleAssignment.findFirst({
            where: { user_id: user.id, tenant_id: TENANT_ID, role_id: mapping.roleId }
        });
        if (!existingAssignment) {
            await prisma.userRoleAssignment.create({
                data: {
                    user_id: user.id,
                    tenant_id: TENANT_ID,
                    role_id: mapping.roleId,
                    is_active: true
                }
            });
            console.log(`  🔗 Role (ID: ${mapping.roleId}) assigned.`);
        }
        else {
            console.log(`  ⏭️  Role assignment already exists.`);
        }
        console.log('');
    }
    console.log('✅ ALL USERS PROVISIONED SUCCESSFULLY');
}
main()
    .catch(e => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed-users.js.map