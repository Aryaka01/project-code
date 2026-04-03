import { Module } from '@nestjs/common';

// ── Dynamic Master Management ──────────────────────────────────────────────
import { MasterDefinitionModule } from './master-definition/master-definition.module';
import { MasterColumnModule } from './master-column/master-column.module';
import { MasterDataModule } from './master-data/master-data.module';
import { MasterReferenceModule } from './master-reference/master-reference.module';

// ── Legacy static masters (preserved from master_backup) ───────────────────
import { CountryModule } from '../master_backup/country/country.module';
import { StateModule } from '../master_backup/state/state.module';
import { DistrictModule } from '../master_backup/district/district.module';
import { BlockModule } from '../master_backup/block/block.module';
import { TehsilModule } from '../master_backup/tehsil/tehsil.module';
import { VillageModule } from '../master_backup/village/village.module';
import { DepartmentModule } from '../master_backup/department/department.module';
import { IssuerModule } from '../master_backup/issuer/issuer.module';
import { ServiceModule } from '../master_backup/service/service.module';
import { FormCategoryModule } from '../master_backup/formCategory/form-category.module';
import { FormTypeModule } from '../master_backup/formType/form-type.module';
import { ServicetypeModule } from '../master_backup/servicetype/servicetype.module';
import { ServicesectorModule } from '../master_backup/servicesector/servicesector.module';
import { ServiceincidenceModule } from '../master_backup/serviceincidence/serviceincidence.module';
import { DocumentCheckpointModule } from '../master_backup/documentCheckpoint/document-checkpoint.module';
import { DocumentMasterModule } from '../master_backup/document/document-master.module';
import { AnchorTypesModule } from '../master_backup/anchorTypes/anchor-types.module';
import { BeneficiaryTypesModule } from '../master_backup/beneficiaryTypes/beneficiary-types.module';
import { RegionCategoriesModule } from '../master_backup/regionCategories/region-categories.module';
import { FinancialParameterModule } from '../master_backup/financialParameter/financial-parameter.module';
import { IncentiveTypesModule } from '../master_backup/incentiveTypes/incentive-types.module';
import { LandCategoriesModule } from '../master_backup/landCategories/land-categories.module';
import { MappingRegionCategoriesModule } from '../master_backup/mappingRegionCategories/mapping-region-categories.module';
import { MsmeYearModule } from '../master_backup/msmeYear/msme-year.module';
import { OccurrencesModule } from '../master_backup/occurrences/occurrences.module';
import { SectorsModule } from '../master_backup/sectors/sectors.module';
import { SubSectorsModule } from '../master_backup/subSectors/sub-sectors.module';
import { UnitCategoriesModule } from '../master_backup/unitCategories/unit-categories.module';
import { UnitTypesModule } from '../master_backup/unitTypes/unit-types.module';
import { MasterTablesModule } from '../master_backup/master-tables/master-tables.module';
import { ActPolicyNotificationModule } from '../master_backup/actPolicyNotification/act-policy-notification.module';
import { NicCodeModule } from '../master_backup/nicCode/nic-code.module';
import { HsnCodeModule } from '../master_backup/hsnCode/hsn-code.module';
import { FormFieldModule } from '../master_backup/formField/form-field.module';
import { UnitOrganisationModule } from '../master_backup/unitOrganisation/unit-organisation.module';
import { UpclSupplyCategoryModule } from '../master_backup/upclSupplyCategory/upcl-supply-category.module';
import { UpclDivisionSubdivisionModule } from '../master_backup/upclDivisionSubdivision/upcl-division-subdivision.module';
import { UpclSupplySubcategoryModule } from '../master_backup/upclSupplySubcategory/upcl-supply-subcategory.module';
import { UpclVoltageModule } from '../master_backup/upclVoltage/upcl-voltage.module';
import { UjsDivisionModule } from '../master_backup/ujsDivision/ujs-division.module';
import { LabourFactoryTypeMasterModule } from '../master_backup/labourFactoryTypeMaster/labour-factory-type-master.module';
import { LabourFactorySec85Module } from '../master_backup/labourFactorySec85/labour-factory-sec85.module';
import { PollutionControlEquipmentModule } from '../master_backup/pollutionControlEquipment/pollution-control-equipment.module';
import { CurrentLanduseModule } from '../master_backup/currentLanduse/current-landuse.module';
import { FormBuilderModule } from '../master_backup/formBuilder/form-builder.module';
import { PollutionCategoriesModule } from '../master_backup/pollutionCategories/pollution-categories.module';
import { ProjectStatusModule } from '../master_backup/projectStatus/project-status.module';
import { LandAllotmentStageModule } from '../master_backup/landAllotmentStage/land-allotment-stage.module';
import { WorkflowJurisdictionLevelModule } from '../master_backup/workflowJurisdictionLevel/workflow-jurisdiction-level.module';
import { WorkflowAssignmentStrategyModule } from '../master_backup/workflowAssignmentStrategy/workflow-assignment-strategy.module';
import { WorkflowActionMasterModule } from '../master_backup/workflowActionMaster/workflow-action-master.module';

@Module({
  imports: [
    // ── New Dynamic Master System ──────────────────────────────────────────
    MasterDefinitionModule,
    MasterColumnModule,
    MasterDataModule,
    MasterReferenceModule,

    // ── Legacy Static Masters ─────────────────────────────────────────────
    CountryModule,
    StateModule,
    DistrictModule,
    BlockModule,
    TehsilModule,
    VillageModule,
    DepartmentModule,
    IssuerModule,
    FormCategoryModule,
    FormFieldModule,
    ServiceModule,
    FormTypeModule,
    ServicetypeModule,
    ServicesectorModule,
    ServiceincidenceModule,
    DocumentCheckpointModule,
    DocumentMasterModule,
    ActPolicyNotificationModule,
    AnchorTypesModule,
    BeneficiaryTypesModule,
    RegionCategoriesModule,
    FinancialParameterModule,
    IncentiveTypesModule,
    LandCategoriesModule,
    MappingRegionCategoriesModule,
    MsmeYearModule,
    OccurrencesModule,
    SectorsModule,
    SubSectorsModule,
    UnitCategoriesModule,
    UnitTypesModule,
    MasterTablesModule,
    NicCodeModule,
    HsnCodeModule,
    UnitOrganisationModule,
    UpclSupplyCategoryModule,
    UpclSupplySubcategoryModule,
    UpclDivisionSubdivisionModule,
    UpclVoltageModule,
    UjsDivisionModule,
    LabourFactoryTypeMasterModule,
    LabourFactorySec85Module,
    PollutionControlEquipmentModule,
    FormBuilderModule,
    PollutionCategoriesModule,
    CurrentLanduseModule,
    ProjectStatusModule,
    LandAllotmentStageModule,
    WorkflowJurisdictionLevelModule,
    WorkflowAssignmentStrategyModule,
    WorkflowActionMasterModule,
  ],
  exports: [
    MasterDefinitionModule,
    MasterColumnModule,
    MasterDataModule,
    MasterReferenceModule,
  ],
})
export class MasterModule {}
