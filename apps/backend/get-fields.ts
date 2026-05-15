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

    const response = fields
      .filter((field) => field.input_type?.trim().toLowerCase() !== 'file')
      .map((field) => ({
        id: field.id,
        field_code: field.formField?.formCheckId || '',
        field_label: field.custom_label || field.formField?.name || '',
        input_type: field.input_type || '',
      }));

    console.log(
      JSON.stringify(
        {
          service_id: serviceId,
          form_id: formId,
          fields: response,
        },
        null,
        2,
      ),
    );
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
