import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function getFieldsForService(serviceId: string, formId: number) {
  try {
    const fields = await prisma.formBuilderField.findMany({
      where: {
        service_id: serviceId,
        form_id: formId,
        is_active: 'Y'
      },
      include: {
        formField: true,
        optionConfig: true
      },
      orderBy: [
        { page_id: 'asc' },
        { category_id: 'asc' },
        { preference: 'asc' }
      ]
    });

    console.log(`Fields for service ${serviceId}, form ${formId}:`);
    fields.forEach(field => {
    console.log(`- ID: ${field.id}, Field Code: ${field.formField?.formCheckId}, Label: ${field.custom_label || field.formField?.name}, Type: ${field.input_type}`);
    });
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Usage: node get-fields.js 968.0 1
const serviceId = process.argv[2] || '968.0';
const formId = 1;

getFieldsForService(serviceId, formId);