const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const users = await prisma.users.findMany({ where: { email: { contains: '@rera.com' } } });
  for (const u of users) {
    const assignment = await prisma.userRoleAssignment.findFirst({ where: { user_id: u.id } });
    if (assignment) {
      await prisma.users.update({ where: { id: u.id }, data: { role_id: assignment.role_id } });
      console.log(`Updated ${u.email} with role_id ${assignment.role_id}`);
    }
  }
}
main().finally(() => prisma.$disconnect());
