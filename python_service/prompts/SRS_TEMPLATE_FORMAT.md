# SRS Template Format Guide
# This file explains the IDEAL format for SRS documents to generate perfect FormBuilder JSON.
# Use this as reference when writing new SRS documents.

## FORMAT RULES:
1. Start with FORM METADATA block
2. Each PAGE must be clearly labeled
3. Each SECTION must be clearly labeled under the page
4. Each FIELD must have: Name | Type | Mandatory | Validation/Notes
5. CONDITIONAL RULES must be clearly stated at the end of each section
6. Use English only for labels. Hindi names can be added in brackets.

## EXAMPLE TEMPLATE:
---
FORM METADATA
Form Name: <Full Form Name>
Department ID: <number>
Service ID: <like 1.0 or 591.0>
Form Type ID: <1=New Application, 2=Renewal, 3=Amendment>

PAGE 1: <Page Name>
  SECTION: <Section Name>
    FIELD: <Field Name> | TYPE: text/select/radio/checkbox/date/tel/email/textarea/file/number | MANDATORY: Yes/No/Conditional | <validation notes>
    ...
  CONDITIONAL RULES:
    - Show <Field Name> only when <Other Field Name> = <value>
    ...

PAGE 2: <Page Name>
  ...
---
