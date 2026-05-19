import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function getRoleIdsForService(
  tenantId: number,
  serviceId: string,
): Promise<number[]> {
  try {
    console.log(
      `\nFetching workflow configurations for tenantId=${tenantId}, serviceId=${serviceId}, status=PUBLISHED...`,
    );

    const configurations = await prisma.workflowConfiguration.findMany({
      where: {
        tenantId,
        serviceId,
        status: 'PUBLISHED',
      },
      select: {
        configuration: true,
      },
    });

    console.log(`Found ${configurations.length} workflow configuration(s)`);

    const roleIds = Array.from(
      new Set(
        configurations.flatMap((config) => {
          try {
            const configData =
              typeof config.configuration === 'string'
                ? JSON.parse(config.configuration)
                : config.configuration;

            return extractRoleIds(configData);
          } catch (parseError) {
            console.warn('Failed to process workflow configuration:', parseError);
            return [];
          }
        }),
      ),
    ).sort((a, b) => a - b);

    console.log(
      `\nFinal Result: Found ${roleIds.length} role(s) for serviceId ${serviceId}`,
    );

    return roleIds;
  } catch (error) {
    console.error('Error fetching role IDs for service:', error);
    throw error;
  }
}

function extractRoleIds(value: unknown): number[] {
  if (Array.isArray(value)) {
    return value.flatMap((item) => extractRoleIds(item));
  }

  if (!value || typeof value !== 'object') {
    return [];
  }

  const record = value as Record<string, unknown>;
  const roleIds: number[] = [];

  if (Array.isArray(record.processes)) {
    for (const process of record.processes) {
      if (!process || typeof process !== 'object') {
        continue;
      }

      const roleId = Number((process as Record<string, unknown>).roleId);
      if (Number.isInteger(roleId) && roleId > 0) {
        roleIds.push(roleId);
      }
    }
  }

  for (const [key, nestedValue] of Object.entries(record)) {
    if (key === 'roleId') {
      const roleId = Number(nestedValue);
      if (Number.isInteger(roleId) && roleId > 0) {
        roleIds.push(roleId);
      }
      continue;
    }

    if (nestedValue && typeof nestedValue === 'object') {
      roleIds.push(...extractRoleIds(nestedValue));
    }
  }

  return roleIds;
}

async function main() {
  const tenantId = 5; // Replace with actual tenant ID
  const serviceId = '968.0'; // Replace with actual service ID

  console.log('='.repeat(60));
  console.log('Fetching Roles by Service');
  console.log('='.repeat(60));

  try {
    const roleIds = await getRoleIdsForService(tenantId, serviceId);
    console.log('\n' + '='.repeat(60));
    console.log('Result:');
    console.log('='.repeat(60));
    console.log(JSON.stringify(roleIds, null, 2));
  } catch (error) {
    console.error('Failed to fetch roles:', error);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
