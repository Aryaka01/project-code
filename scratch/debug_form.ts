import { PrismaClient } from '@prisma/client';
import { FbDashboardService } from './apps/backend/src/modules/fb-dashboard/fb-dashboard.service';

async function test() {
  const prisma = new PrismaClient();
  // @ts-ignore
  const service = new FbDashboardService(prisma);
  
  try {
    const result = await service.getOfficerForm(10043, 211, 62); // Assuming officerId 62 from previous logs
    console.log(JSON.stringify(result, null, 2));
  } catch (e) {
    console.error(e);
  } finally {
    await prisma.$disconnect();
  }
}

test();
