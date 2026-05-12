import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function getServiceIdsForUserRole(tenantId: number, userRoleId: number): Promise<string[]> {
  try {
    console.log(`\nFetching workflow configurations for tenantId=${tenantId}, status=PUBLISHED...`);
    
    const configurations = await prisma.workflowConfiguration.findMany({
      where: {
        tenantId: tenantId,
        status: 'PUBLISHED'
      },
      select: {
        serviceId: true,
        configuration: true
      }
    });

    console.log(`Found ${configurations.length} workflow configuration(s)`);

    const serviceIds: string[] = [];

    for (const config of configurations) {
      try {
        console.log(`\nProcessing configuration for serviceId: ${config.serviceId}`);
        
        // configuration is already JSON (not a string), so no need to parse
        const configData = typeof config.configuration === 'string' 
          ? JSON.parse(config.configuration) 
          : config.configuration;

        console.log(`Configuration type: ${typeof configData}`);
        console.log(`Configuration keys: ${Array.isArray(configData) ? 'Array' : Object.keys(configData).join(', ')}`);

        // Check if the configuration contains the user's roleId
        if (containsRoleId(configData, userRoleId)) {
          console.log(`✓ Found roleId ${userRoleId} in this configuration`);
          if (config.serviceId && !serviceIds.includes(config.serviceId)) {
            serviceIds.push(config.serviceId);
          }
        } else {
          console.log(`✗ roleId ${userRoleId} not found in this configuration`);
        }
      } catch (parseError) {
        console.warn(`Failed to process configuration for serviceId ${config.serviceId}:`, parseError);
      }
    }

    console.log(`\n\nFinal Result: Found ${serviceIds.length} service(s) for roleId ${userRoleId}`);
    return serviceIds;
  } catch (error) {
    console.error('Error fetching service IDs for user role:', error);
    throw error;
  }
}

function containsRoleId(obj: any, roleId: number): boolean {
  // Optimized check for workflow configuration structure
  // First check if this is a processes array (common in workflow configs)
  if (Array.isArray(obj)) {
    return obj.some(item => containsRoleId(item, roleId));
  }

  if (typeof obj === 'object' && obj !== null) {
    // Specifically check the processes array if it exists
    if (Array.isArray(obj.processes)) {
      for (const process of obj.processes) {
        if (process.roleId === roleId) {
          return true;
        }
      }
    }

    // Recursively search through all other properties
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        // Direct roleId match
        if (key === 'roleId' && obj[key] === roleId) {
          return true;
        }
        // Recursive search for nested structures
        if (typeof obj[key] === 'object' && obj[key] !== null) {
          if (containsRoleId(obj[key], roleId)) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

// Example usage
async function main() {
  const tenantId = 5; // Replace with actual tenant ID
  const userRoleId = 261; // Replace with actual user role ID

  console.log('='.repeat(60));
  console.log('Fetching Services by User Role');
  console.log('='.repeat(60));

  try {
    const serviceIds = await getServiceIdsForUserRole(tenantId, userRoleId);
    console.log('\n' + '='.repeat(60));
    console.log('Result:');
    console.log('='.repeat(60));
    console.log(JSON.stringify(serviceIds, null, 2));
  } catch (error) {
    console.error('Failed to fetch services:', error);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());