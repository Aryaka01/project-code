import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient, Prisma } from '@prisma/client';

/**
 * Universal function to strip unknown fields and handle naming mismatches
 * using Prisma DMMF metadata.
 */
function sanitizeData(modelName: string | undefined, data: any): any {
  if (!modelName || !data || typeof data !== 'object') return data;

  // For arrays (createMany, updateMany), sanitize each element
  if (Array.isArray(data)) {
    return data.map((item) => sanitizeData(modelName, item));
  }

  const dmmf = (Prisma as any).dmmf;
  const model = dmmf?.datamodel?.models?.find(
    (m: any) => m.name === modelName,
  );
  if (!model) return data;

  const validFields = new Set(model.fields.map((f: any) => f.name));
  const sanitized: any = {};
  let hasChanges = false;

  // Define aliases for common frontend/backend naming mismatches
  const aliases: Record<string, string> = {
    logoUrl: 'logo_url',
    primaryColor: 'primary_color',
    isActive: 'is_active',
  };

  for (const key in data) {
    if (validFields.has(key)) {
      sanitized[key] = data[key];
    } else if (aliases[key] && validFields.has(aliases[key])) {
      // Map alias to valid field (e.g., logoUrl -> logo_url)
      sanitized[aliases[key]] = data[key];
      hasChanges = true;
    } else {
      // Drop unknown field
      hasChanges = true;
    }
  }

  return hasChanges ? sanitized : data;
}

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super();
    
    // Prisma 6 universal solution using Extensions ($extends)
    // We return the extended client from the constructor to replace the instance
    return this.$extends({
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            const _args = args as any;
            if (
              ['create', 'update', 'upsert', 'createMany', 'updateMany'].includes(
                operation,
              )
            ) {
              if (_args.data) {
                _args.data = sanitizeData(model, _args.data);
              }
              if (operation === 'upsert') {
                if (_args.create)
                  _args.create = sanitizeData(model, _args.create);
                if (_args.update)
                  _args.update = sanitizeData(model, _args.update);
              }
            }
            return query(_args);
          },
        },
      },
    }) as any;
  }

  async onModuleInit() {
    // Note: The extended client doesn't have $connect, 
    // but the base client does. However, since we returned 'any', 
    // we should be careful. 
    // Usually $connect is called automatically on first query.
    await (this as any).$connect?.();
  }

  async onModuleDestroy() {
    await (this as any).$disconnect?.();
  }
}
