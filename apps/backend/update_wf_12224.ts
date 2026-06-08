import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const newConfig = {
  "processes": [
    {
      "name": "Long-Term Submission",
      "roleId": 223,
      "actions": [
        {
          "actionCode": "FORWARD",
          "actionLabel": "Submit",
          "transitions": [{ "label": "Submit for Review", "priority": 0, "targetProcessCode": "P_FORK" }],
          "displayOrder": 0,
          "requiresReason": false,
          "requiresComment": false,
          "requiresDocument": false
        }
      ],
      "nodeType": "START",
      "roleName": "Applicant / Citizen",
      "slaHours": 0,
      "positionX": 100,
      "positionY": 200,
      "stepOrder": 1,
      "processCode": "P_001",
      "assigneeType": "ROLE",
      "slaBreachAction": "NONE",
      "canVerifyDocument": false,
      "allowPaymentDemand": false,
      "canRevertToApplicant": false
    },
    {
      "name": "Split Review",
      "actions": [],
      "nodeType": "FORK",
      "slaHours": 0,
      "positionX": 350,
      "positionY": 200,
      "stepOrder": 2,
      "processCode": "P_FORK",
      "assigneeType": "ROLE",
      "slaBreachAction": "NONE",
      "canVerifyDocument": false,
      "allowPaymentDemand": false,
      "forkJoinMetadata": {
        "type": "FORK",
        "partnerProcessCode": "P_JOIN",
        "branchProcessCodes": ["P_002", "P_003"]
      }
    },
    {
      "name": "Document Verification",
      "roleId": 233,
      "actions": [
        {
          "actionCode": "FORWARD",
          "actionLabel": "Verify & Forward",
          "transitions": [{ "label": "Forward to Join", "priority": 0, "targetProcessCode": "P_JOIN" }],
          "displayOrder": 0,
          "requiresReason": false,
          "requiresComment": true,
          "requiresDocument": false
        },
        {
          "actionCode": "REVERT",
          "actionLabel": "Send Back to Applicant",
          "transitions": [{ "label": "Revert", "priority": 0, "targetProcessCode": "P_001" }],
          "displayOrder": 1,
          "requiresReason": false,
          "requiresComment": true,
          "requiresDocument": false
        }
      ],
      "nodeType": "STANDARD",
      "roleName": "Document Verifier",
      "slaHours": 0,
      "positionX": 600,
      "positionY": 100,
      "stepOrder": 3,
      "formTypeId": 2,
      "processCode": "P_002",
      "assigneeType": "ROLE",
      "slaBreachAction": "NONE",
      "canVerifyDocument": true,
      "allowPaymentDemand": false,
      "canRevertToApplicant": true
    },
    {
      "name": "Town Planning Review",
      "roleId": 229,
      "actions": [
        {
          "actionCode": "FORWARD",
          "actionLabel": "Review & Forward",
          "transitions": [{ "label": "Forward to Join", "priority": 0, "targetProcessCode": "P_JOIN" }],
          "displayOrder": 0,
          "requiresReason": false,
          "requiresComment": true,
          "requiresDocument": false
        },
        {
          "actionCode": "REVERT",
          "actionLabel": "Send Back to Applicant",
          "transitions": [{ "label": "Revert", "priority": 0, "targetProcessCode": "P_001" }],
          "displayOrder": 1,
          "requiresReason": false,
          "requiresComment": true,
          "requiresDocument": false
        }
      ],
      "nodeType": "STANDARD",
      "roleName": "HOD / Town Planning Department",
      "slaHours": 0,
      "positionX": 600,
      "positionY": 300,
      "stepOrder": 4,
      "formTypeId": 2,
      "processCode": "P_003",
      "assigneeType": "ROLE",
      "slaBreachAction": "NONE",
      "canVerifyDocument": false,
      "allowPaymentDemand": false,
      "canRevertToApplicant": true
    },
    {
      "name": "Merge Reviews",
      "actions": [
        {
          "actionCode": "CONTINUE",
          "actionLabel": "Continue",
          "transitions": [{ "label": "Proceed to Final Approval", "priority": 0, "targetProcessCode": "P_004" }],
          "displayOrder": 0,
          "requiresReason": false,
          "requiresComment": false,
          "requiresDocument": false
        }
      ],
      "nodeType": "JOIN",
      "slaHours": 0,
      "positionX": 850,
      "positionY": 200,
      "stepOrder": 5,
      "processCode": "P_JOIN",
      "assigneeType": "ROLE",
      "slaBreachAction": "NONE",
      "canVerifyDocument": false,
      "allowPaymentDemand": false,
      "forkJoinMetadata": {
        "type": "JOIN",
        "partnerProcessCode": "P_FORK",
        "joinStrategy": "ALL"
      }
    },
    {
      "name": "Final Approval",
      "roleId": 226,
      "actions": [
        {
          "actionCode": "CHALLAN",
          "actionLabel": "Generate Challan",
          "transitions": [{ "label": "Stay for Payment", "priority": 0, "targetProcessCode": "P_004" }],
          "displayOrder": 0,
          "requiresReason": false,
          "requiresComment": true,
          "requiresDocument": false
        },
        {
          "actionCode": "APPROVE",
          "actionLabel": "Final Approve",
          "transitions": [{ "label": "Approve to Completion", "priority": 0, "targetProcessCode": "P_005" }],
          "displayOrder": 1,
          "requiresReason": false,
          "requiresComment": true,
          "requiresDocument": false
        },
        {
          "actionCode": "REJECT",
          "actionLabel": "Reject",
          "transitions": [{ "label": "Reject Application", "priority": 0, "targetProcessCode": "P_005" }],
          "displayOrder": 2,
          "requiresReason": false,
          "requiresComment": true,
          "requiresDocument": false
        }
      ],
      "nodeType": "STANDARD",
      "roleName": "Divisional Office / HOD",
      "slaHours": 0,
      "positionX": 1100,
      "positionY": 200,
      "stepOrder": 6,
      "formTypeId": 2,
      "processCode": "P_004",
      "assigneeType": "ROLE",
      "slaBreachAction": "NONE",
      "canVerifyDocument": false,
      "allowPaymentDemand": true
    },
    {
      "name": "Permission Completion",
      "actions": [],
      "nodeType": "END",
      "slaHours": 0,
      "positionX": 1400,
      "positionY": 200,
      "stepOrder": 7,
      "processCode": "P_005",
      "assigneeType": "ROLE",
      "slaBreachAction": "NONE",
      "canVerifyDocument": false,
      "allowPaymentDemand": false
    }
  ],
  "fieldPermissions": []
};

async function main() {
  // Find the current config for service 12224.0
  const existing = await prisma.workflowConfiguration.findFirst({
    where: { serviceId: '12224.0' },
    orderBy: { version: 'desc' },
    select: { id: true, version: true, code: true, name: true }
  });

  if (!existing) {
    console.error('No workflow configuration found for serviceId 12224.0');
    process.exit(1);
  }

  console.log(`Found config id=${existing.id}, version=${existing.version}, code="${existing.code}", name="${existing.name}"`);
  console.log('Updating configuration JSON with parallel FORK/JOIN flow...');

  const updated = await prisma.workflowConfiguration.update({
    where: { id: existing.id },
    data: {
      configuration: newConfig as any,
    },
    select: { id: true, version: true }
  });

  console.log(`✅ Successfully updated config id=${updated.id}, version=${updated.version}`);
  console.log(`   New flow: Submit → FORK → [Document Verifier (role 233) + Town Planning (role 229)] → JOIN → Final Approval (role 226) → End`);
}

main()
  .catch(e => { console.error('Error:', e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
