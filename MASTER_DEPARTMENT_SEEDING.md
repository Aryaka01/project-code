# Master Department Structure Seeding

## Overview

Created a comprehensive seeding system for Department and Sub-Department hierarchies using the Master tables (MasterDefinition, MasterColumnDefinition, MasterData, and MasterDataReference).

## Structure

### Tables Used:

1. **master_definition** - Defines the structure of departments and sub-departments
2. **master_column_definition** - Defines individual columns/fields for each master
3. **master_data** - Stores actual department and sub-department records
4. **master_data_reference** - Creates relationships between departments and sub-departments

### Created Masters:

#### 1. Department Master

- **Code**: DEPARTMENT
- **System**: Yes (is_system: true)
- **Icon**: pi pi-fw pi-building
- **Fields**:
  - name (TEXT, Required, Searchable)
  - unique_tag (TEXT, Required, Unique)
  - abbreviation (TEXT, Required)
  - dept_type (SELECT, States: Central/State)
  - icon (TEXT, Optional)
  - is_active (BOOLEAN)

**Departments Seeded** (5 departments):

1. Agriculture Department - AGR
2. Health Department - HLTH
3. Education Department - EDU
4. Public Works Department - PWD
5. Labor Department - LBR

#### 2. Sub Department Master

- **Code**: SUB_DEPARTMENT
- **System**: Yes (is_system: true)
- **Icon**: pi pi-fw pi-sitemap
- **Fields**:
  - department_id (SELECT, Required, Links to Department)
  - name (TEXT, Required, Searchable)
  - unique_tag (TEXT, Required, Unique)
  - abbreviation (TEXT, Required)
  - description (TEXT, Optional)
  - is_active (BOOLEAN)

**Sub-Departments Seeded** (10 sub-departments):

- **Agriculture**: Agricultural Extension, Soil & Water Conservation
- **Health**: Public Health Division, Disease Surveillance
- **Education**: Primary Education, Secondary Education
- **PWD**: Road Construction, Water Supply Division
- **Labor**: Labor Standards, Mine Safety & Health

### Relationships:

- SubDepartments are linked to Departments via:
  - `department_id` field in SubDepartment data
  - `MasterDataReference` table with `column_key: 'department_id'`

## Files Created/Modified:

### New Files:

- `prisma/seeds/master-department-structure.seed.ts` - Main seeding logic

### Modified Files:

- `prisma/seed.ts` - Added import and function call

## Database Operations:

### Truncate Order (from seed.ts):

```
master_data_reference (FK dependencies first)
↓
master_column_definition (FK to master_definition)
↓
master_data (FK to master_definition & users)
↓
master_definition
```

### Sequences Updated:

- `master_definition_id_seq`
- `master_column_definition_id_seq`
- `master_data_id_seq`
- `master_data_reference_id_seq`

## Running the Seed:

```bash
# Reset database and seed all data
npx prisma migrate reset

# Or just run seed
npx prisma db seed
```

## Key Features:

✅ **Hierarchical Structure**: Sub-departments properly linked to parent departments
✅ **Flexible Column Design**: Uses JSON for options and validation rules
✅ **Extensible**: New departments/sub-departments can be easily added
✅ **Searchable & Filterable**: Configured for UI data table operations
✅ **Unique Constraints**: Ensures no duplicate tags or codes
✅ **Relations Intact**: Uses MasterDataReference for enforcing relationships

## Expected Data After Seeding:

- **5 Department Records** in master_data
- **10 Sub-Department Records** in master_data
- **10 MasterDataReferences** linking sub-departments to departments
- **6 Column Definitions** for Department master
- **6 Column Definitions** for Sub-Department master

All with proper audit fields (created_by, created_at, updated_at) automatically managed.
