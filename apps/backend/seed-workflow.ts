import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Standard bcrypt hash (same as other dev users)
const PASSWORD_HASH = '$2b$10$jDGAlAO1.K2xBD3CTLRE7uFffWc49Dn6mybMc/rWBDoPS3arGHze2';

const TENANT_ID = 4;
const DEPARTMENT_ID = 16; // matches m_service.department_id for service 12222.0
const SERVICE_ID = '12222.0';

async function main() {
  console.log('==========================================================');
  console.log(' SEEDING: 3-Step Workflow for Tenant 4');
  console.log('==========================================================\n');

  // ── Step 1: Create Roles ─────────────────────────────────────
  console.log('📋 Step 1: Creating roles...');

  const roleDefinitions = [
    { name: 'Division_Clerk' },
    { name: 'Division_Officer' },
  ];

  const roleMap: Record<string, number> = {};

  for (const roleDef of roleDefinitions) {
    let role = await prisma.roles.findFirst({ where: { name: roleDef.name } });
    if (!role) {
      role = await prisma.roles.create({
        data: { name: roleDef.name, tenant_id: TENANT_ID },
      });
      console.log(`  ✅ Created role: ${roleDef.name} (id: ${role.id})`);
    } else {
      console.log(`  ⏭️  Role exists: ${roleDef.name} (id: ${role.id})`);
    }
    roleMap[roleDef.name] = role.id;
  }

  // ── Step 2: Create Users ─────────────────────────────────────
  console.log('\n👤 Step 2: Creating users...');

  const userDefinitions = [
    { email: 'division.clerk@test.com',   fullName: 'Division Clerk User',   roleName: 'Division_Clerk' },
    { email: 'division.officer@test.com', fullName: 'Division Officer User', roleName: 'Division_Officer' },
  ];

  for (const userDef of userDefinitions) {
    const existing = await prisma.users.findFirst({ where: { email: userDef.email } });
    if (existing) {
      console.log(`  ⏭️  User exists: ${userDef.email}`);
      continue;
    }
    await prisma.users.create({
      data: {
        email: userDef.email,
        password_hash: PASSWORD_HASH,
        password_algo: 'bcrypt',
        user_type: 'DEPARTMENT',
        role_id: roleMap[userDef.roleName],
        tenant_id: TENANT_ID,
        is_email_verified: 1,
        department_user: {
          create: {
            full_name: userDef.fullName,
            email: userDef.email,
            dept_id: DEPARTMENT_ID,
            tahsil_id: 0, block_id: 0, office_id: 0, division_id: 0,
          },
        },
      },
    });
    console.log(`  ✅ Created user: ${userDef.email} → ${userDef.roleName}`);
  }

  // ── Step 3: Create Workflow ──────────────────────────────────
  console.log('\n🔧 Step 3: Creating workflow...');
  // Delete ALL existing workflows for this service (and their runtime data)
  const existingWfs = await prisma.workflowDefinition.findMany({
    where: { serviceId: SERVICE_ID },
    select: { id: true, name: true, status: true },
  });

  if (existingWfs.length > 0) {
    for (const wf of existingWfs) {
      // Delete runtime audit logs first
      const fwdLevels = await prisma.tWorkflowForwardLevel.findMany({
        where: { workflowDefId: wf.id },
        select: { id: true },
      });
      if (fwdLevels.length > 0) {
        const fwdIds = fwdLevels.map(f => f.id);
        await prisma.tWorkflowAudit.deleteMany({ where: { forwardLevelId: { in: fwdIds } } });
        await prisma.tWorkflowForwardLevel.deleteMany({ where: { workflowDefId: wf.id } });
        console.log(`  🗑️  Deleted ${fwdLevels.length} runtime instance(s) for workflow ${wf.id}`);
      }
      // Now delete the definition (cascades to processes, actions, transitions)
      await prisma.workflowDefinition.delete({ where: { id: wf.id } });
      console.log(`  🗑️  Deleted: "${wf.name}" (id: ${wf.id}, status: ${wf.status})`);
    }
  } else {
    console.log('  ℹ️  No existing workflows found for this service');
  }

  const wfDef = await prisma.workflowDefinition.create({
    data: {
      tenantId: TENANT_ID,
      departmentId: DEPARTMENT_ID,
      serviceId: SERVICE_ID,
      code: 'WF_CITIZEN_CLERK_OFFICER',
      name: 'Citizen → Clerk → Officer Workflow',
      description: 'Citizen submits → Division Clerk reviews → Division Officer approves/rejects',
      version: 1,
      status: 'PUBLISHED',
    },
  });
  console.log(`  ✅ Created: ${wfDef.name} (id: ${wfDef.id})`);

  // ── Step 4: Nodes ────────────────────────────────────────────
  console.log('\n🧩 Step 4: Creating nodes...');

  const citizenNode = await prisma.workflowProcess.create({
    data: {
      workflowDefId: wfDef.id, processCode: 'P_001', stepOrder: 1,
      name: 'Citizen Submit', nodeType: 'START', assigneeType: 'ROLE',
      positionX: 100, positionY: 200,
    },
  });
  console.log('  ✅ #1 Citizen Submit (START)');

  const clerkNode = await prisma.workflowProcess.create({
    data: {
      workflowDefId: wfDef.id, processCode: 'P_002', stepOrder: 2,
      name: 'Division Clerk', nodeType: 'STANDARD', assigneeType: 'ROLE',
      roleId: roleMap['Division_Clerk'],
      formTypeId: 2,
      positionX: 450, positionY: 200,
    },
  });
  console.log(`  ✅ #2 Division Clerk → Role: Division_Clerk (id: ${roleMap['Division_Clerk']})`);

  const officerNode = await prisma.workflowProcess.create({
    data: {
      workflowDefId: wfDef.id, processCode: 'P_003', stepOrder: 3,
      name: 'Division Officer', nodeType: 'STANDARD', assigneeType: 'ROLE',
      roleId: roleMap['Division_Officer'],
      formTypeId: 2,
      positionX: 800, positionY: 200,
    },
  });
  console.log(`  ✅ #3 Division Officer → Role: Division_Officer (id: ${roleMap['Division_Officer']})`);

  const endNode = await prisma.workflowProcess.create({
    data: {
      workflowDefId: wfDef.id, processCode: 'P_004', stepOrder: 4,
      name: 'End', nodeType: 'END', assigneeType: 'ROLE',
      positionX: 1150, positionY: 200,
    },
  });
  console.log('  ✅ #4 End (END)');

  // ── Step 5: Actions ──────────────────────────────────────────
  console.log('\n⚡ Step 5: Creating actions...');

  // Citizen: Submit
  const citizenSubmit = await prisma.workflowProcessAction.create({
    data: { processId: citizenNode.id, actionCode: 'FORWARD', actionLabel: 'Submit Application', displayOrder: 0 },
  });

  // Clerk: Forward, Revert
  const clerkForward = await prisma.workflowProcessAction.create({
    data: { processId: clerkNode.id, actionCode: 'FORWARD', actionLabel: 'Forward to Division Officer', displayOrder: 0 },
  });
  const clerkRevert = await prisma.workflowProcessAction.create({
    data: { processId: clerkNode.id, actionCode: 'REVERT', actionLabel: 'Revert to Citizen', displayOrder: 1 },
  });

  // Officer: Approve, Reject, Revert
  const officerApprove = await prisma.workflowProcessAction.create({
    data: { processId: officerNode.id, actionCode: 'APPROVE', actionLabel: 'Approve', displayOrder: 0 },
  });
  const officerReject = await prisma.workflowProcessAction.create({
    data: { processId: officerNode.id, actionCode: 'REJECT', actionLabel: 'Reject', displayOrder: 1 },
  });
  const officerRevert = await prisma.workflowProcessAction.create({
    data: { processId: officerNode.id, actionCode: 'REVERT', actionLabel: 'Revert to Clerk', displayOrder: 2 },
  });

  console.log('  ✅ Citizen: Submit Application');
  console.log('  ✅ Clerk: Forward to Division Officer, Revert to Citizen');
  console.log('  ✅ Officer: Approve, Reject, Revert to Clerk');

  // ── Step 6: Transitions ──────────────────────────────────────
  console.log('\n🔗 Step 6: Creating transitions...');

  // Citizen Submit → Clerk
  await prisma.workflowTransition.create({
    data: { sourceProcessId: citizenNode.id, targetProcessId: clerkNode.id, actionId: citizenSubmit.id, label: 'Submit', priority: 0 },
  });
  console.log('  ✅ Citizen → [Submit] → Division Clerk');

  // Clerk Forward → Officer
  await prisma.workflowTransition.create({
    data: { sourceProcessId: clerkNode.id, targetProcessId: officerNode.id, actionId: clerkForward.id, label: 'Forward', priority: 0 },
  });
  console.log('  ✅ Clerk → [Forward] → Division Officer');

  // Clerk Revert → Citizen
  await prisma.workflowTransition.create({
    data: { sourceProcessId: clerkNode.id, targetProcessId: citizenNode.id, actionId: clerkRevert.id, label: 'Revert', priority: 0 },
  });
  console.log('  ✅ Clerk → [Revert] → Citizen (resubmit)');

  // Officer Approve → End
  await prisma.workflowTransition.create({
    data: { sourceProcessId: officerNode.id, targetProcessId: endNode.id, actionId: officerApprove.id, label: 'Approve', priority: 0 },
  });
  console.log('  ✅ Officer → [Approve] → End ✓');

  // Officer Reject → End
  await prisma.workflowTransition.create({
    data: { sourceProcessId: officerNode.id, targetProcessId: endNode.id, actionId: officerReject.id, label: 'Reject', priority: 0 },
  });
  console.log('  ✅ Officer → [Reject] → End ✗');

  // Officer Revert → Clerk
  await prisma.workflowTransition.create({
    data: { sourceProcessId: officerNode.id, targetProcessId: clerkNode.id, actionId: officerRevert.id, label: 'Revert', priority: 0 },
  });
  console.log('  ✅ Officer → [Revert] → Division Clerk');

  printSummary();
}

function printSummary() {
  console.log('\n==========================================================');
  console.log(' ✅ SEEDING COMPLETE!');
  console.log('==========================================================');
  console.log('');
  console.log(' Workflow:');
  console.log(' ┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐');
  console.log(' │  Citizen Submit  │────►│  Division Clerk  │────►│ Division Officer │───► END');
  console.log(' │     (START)      │◄────│  Forward/Revert  │◄────│ Approve/Reject/  │');
  console.log(' └──────────────────┘     └──────────────────┘     │ Revert to Clerk  │');
  console.log('                                                   └──────────────────┘');
  console.log('');
  console.log(' 🔑 Login Credentials:');
  console.log(' ┌─────────────────────────────┬──────────────────┐');
  console.log(' │ Email                       │ Role             │');
  console.log(' ├─────────────────────────────┼──────────────────┤');
  console.log(' │ division.clerk@test.com     │ Division Clerk   │');
  console.log(' │ division.officer@test.com   │ Division Officer │');
  console.log(' └─────────────────────────────┴──────────────────┘');
  console.log(' Password: same as your other dev users');
  console.log(' Tenant: 4 | Service: 12222.0 | Status: PUBLISHED');
  console.log('==========================================================');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
