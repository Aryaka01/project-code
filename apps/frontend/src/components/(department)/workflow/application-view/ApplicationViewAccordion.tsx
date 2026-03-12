"use client";

import { useMemo, type CSSProperties, type ReactNode } from "react";
import {
  useMasterOptions,
  MasterOption,
  useNicCodes,
} from "@/hooks/investor/inprinciple/useMasterOptions";
import { useServiceSectors } from "@/hooks/master/useServicesectors";
import {
  valueOrNA,
  formatDateTime,
  formatYesNo,
} from "@/components/(investor)/inprinciple/utils/printUtils";
import { buildDocumentUrl } from "@/components/common/documentUtils";
const formatWordValue = (value: any) => {
  if (value === undefined || value === null || value === "") return "N/A";
  const text = String(value);
  const hasDigits = /\d/.test(text);
  const hasSpecial = /[@-]/.test(text);
  if (hasDigits || hasSpecial) return text;
  return text
    .replace(/_/g, " ")
    .split(" ")
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ""))
    .join(" ")
    .trim();
};

const capitalizeValue = (value: any) => {
  if (value === undefined || value === null || value === "") return "N/A";
  const text = String(value).trim();
  if (!text) return "N/A";
  const lower = text.toLowerCase();
  return `${lower.charAt(0).toUpperCase()}${lower.slice(1)}`;
};

const formatWorkflowStatus = (status?: string | null) => {
  const code = String(status || "").trim().toUpperCase();
  const map: Record<string, string> = {
    P: "Pending",
    PENDING: "Pending",
    F: "Forwarded",
    FORWARDED: "Forwarded",
    FA: "Forwarded to Approver",
    A: "Approved",
    APPROVED: "Approved",
    R: "Rejected",
    REJECTED: "Rejected",
    RBI: "Reverted to Investor",
    H: "On Hold",
    HOLD: "On Hold",
  };
  return map[code] || valueOrNA(status);
};

type AccordionRow = {
  label: string;
  value: string | ReactNode;
  label2?: string;
  value2?: string | ReactNode;
};

  const getMasterLabel = (options: MasterOption[] = [], value?: string | number | null) => {
    if (value === undefined || value === null || value === "") return undefined;
    const key = String(value);
    const match = options.find((option) => String(option.value) === key);
    return match?.label;
  };

const InfoTable = ({
  rows,
  borderless = false,
}: {
  rows: AccordionRow[];
  borderless?: boolean;
}) => {
  const labelStyle = {
    width: "22%",
    border: borderless ? "none" : undefined,
    padding: borderless ? "0.35rem" : undefined,
  };

  const valueStyle = {
    width: "28%",
    border: borderless ? "none" : undefined,
    padding: borderless ? "0.35rem" : undefined,
  };

  const bordertyle: CSSProperties | undefined = borderless
    ? { borderCollapse: "collapse", border: "none" }
    : undefined;

  return (
    <table
      className={`table table-sm ${borderless ? "table-borderless" : "table-bordered"} mb-0`}
      style={bordertyle}
    >
      <tbody style={bordertyle}>
        {rows.map((row, index) => (
          <tr key={`${row.label}-${index}`}>
            <td className="fw-semibold text-muted text-start" style={labelStyle}>
              <strong>{row.label}</strong>
            </td>
            <td className="text-start fw-normal" style={valueStyle}>
              {row.value || "N/A"}
            </td>
            {row.label2 ? (
              <>
                <td className="fw-semibold text-muted text-start" style={labelStyle}>
                  <strong>{row.label2}</strong>
                </td>
                <td className="text-start fw-normal" style={valueStyle}>
                  {row.value2 || "N/A"}
                </td>
              </>
            ) : (
              <>
                <td className="fw-semibold text-muted text-start" style={labelStyle}></td>
                <td className="text-start fw-normal" style={valueStyle}></td>
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const DataTable = ({
  headers,
  rows,
  columnWidths,
  headerAlignments,
  rowAlignments,
}: {
  headers: string[];
  rows: Array<(string | ReactNode)[]>;
  columnWidths?: string[];
  headerAlignments?: Array<'start' | 'center' | 'end'>;
  rowAlignments?: Array<'start' | 'center' | 'end'>;
}) => (
  <table className="table table-bordered table-sm mb-0">
    <thead className="bg-light">
      <tr>
        {headers.map((header, index) => {
          const align = headerAlignments?.[index] || 'start';
          return (
            <th
              key={header}
              className={`text-muted small fw-semibold text-${align}`}
              style={{ width: columnWidths?.[index] }}
            >
              {header}
            </th>
          );
        })}
      </tr>
    </thead>
    <tbody>
      {rows.length === 0 ? (
        <tr>
          <td
            colSpan={headers.length}
            className={`text-${rowAlignments?.[0] || 'start'} text-muted`}
          >
            No records found.
          </td>
        </tr>
      ) : (
        rows.map((row, idx) => (
          <tr key={`row-${idx}`}>
            {row.map((cell, cellIndex) => {
              const align = rowAlignments?.[cellIndex] || 'start';
              return (
                <td key={`cell-${idx}-${cellIndex}`} className={`text-${align}`}>
                  {cell}
                </td>
              );
            })}
          </tr>
        ))
      )}
    </tbody>
  </table>
);

const Section = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <details className="border rounded mb-3" open>
    <summary className="py-2 px-3 bg-white fw-semibold">{title}</summary>
    <div className="p-3 bg-white pb-4">{children}</div>
  </details>
);

const getDocumentPathFromValue = (doc?: any) => {
  if (!doc) return "";
  if (typeof doc === "string") return doc.trim();
  return (
    (doc.filePath && String(doc.filePath)) ||
    (doc.file_path && String(doc.file_path)) ||
    (doc.path && String(doc.path)) ||
    ""
  ).trim();
};

const getDocumentFileNameFromValue = (doc: any, fallbackPath: string) => {
  if (!doc) return fallbackPath.split("/").pop() || fallbackPath;
  return (
    doc.fileName ||
    doc.file_name ||
    doc.originalName ||
    doc.original_name ||
    fallbackPath.split("/").pop() ||
    fallbackPath
  );
};

const renderDocumentLink = (
  doc: any,
  baseApiUrl: string,
  fallbackLabel?: string
) => {
  const path = getDocumentPathFromValue(doc);
  if (!path) {
    return (
      <span className="text-muted small">{fallbackLabel || "No document uploaded"}</span>
    );
  }
  const fileName = getDocumentFileNameFromValue(doc, path);
  const url = buildDocumentUrl(path, baseApiUrl);
  return (
    <a href={url} target="_blank" rel="noreferrer" className="text-decoration-underline">
      {fileName}
    </a>
  );
};

type ApplicationViewAccordionProps = {
  draft: {
    submissionId: number;
    status?: string;
    serviceId?: string;
    ubuId?: string | null;
    submittedOn?: string | null;
    applicationCreatedDate?: string | null;
    applicationUpdatedDateTime?: string | null;
    unitName?: string;
  };
  formData: any;
};

export default function ApplicationViewAccordion({
  draft,
  formData,
}: ApplicationViewAccordionProps) {
  const { data: nicCodes = [] } = useNicCodes();
  const { data: serviceSectors = [] } = useServiceSectors({ isActive: true });
  const { data: countryOptions = [] } = useMasterOptions("COUNTRY");
  const { data: stateOptions = [] } = useMasterOptions("STATE");

  const company = formData.company || {};
  const requirement = formData.requirement || {};
  const land = requirement.land || {};
  const finance = formData.finance || {};
  const existingFinance = formData.finance_existing || {};
  const project = formData.project || {};
  const promoters = Array.isArray(formData.promoter?.entries)
    ? formData.promoter.entries
    : [];
  const authorized = formData.authorized || {};
  const capacityItems = Array.isArray(project.capacity_items)
    ? project.capacity_items
    : [];
  const productItems = Array.isArray(project.product_items)
    ? project.product_items
    : [];

  const requirementTypeLabel = useMemo(() => {
    const value = String(land.requirement_type || "").toLowerCase();
    if (value === "land") return "Land";
    if (value === "built_up_space_it_ites") return "Built-up space (IT/ITES)";
    return valueOrNA(land.requirement_type);
  }, [land.requirement_type]);

  const utilityDetails = (requirement.water?.details || []).map((item: any) => item);
  const electricityDetails = (requirement.power?.details || []).map((item: any) => item);

  const landStateId =
    land.state || land.stateId || land.state_id || company?.corp?.state || company?.corp?.stateId || null;
  const corpStateId = company?.corp?.state || company?.corp?.stateId || company?.corp?.state_id || null;
  const reqDistrictId = land.district || land.districtId || land.district_id || null;
  const corpDistrictId =
    company?.corp?.district || company?.corp?.districtId || company?.corp?.district_id || null;
  const reqBlockId = land.block || land.blockId || land.block_id || null;
  const corpBlockId =
    company?.corp?.block || company?.corp?.blockId || company?.corp?.block_id || null;

  const { data: corpDistrictOptions = [] } = useMasterOptions(
    "DISTRICT",
    corpStateId,
    !!corpStateId
  );
  const corpDistrictLabel =
    getMasterLabel(corpDistrictOptions, corpDistrictId) ||
    valueOrNA(company?.corp?.district || company?.corp?.districtId);
  const { data: corpBlockOptions = [] } = useMasterOptions("BLOCK", corpDistrictId, !!corpDistrictId);
  const corpBlockLabel =
    getMasterLabel(corpBlockOptions, corpBlockId) ||
    valueOrNA(company?.corp?.block || company?.corp?.blockId);

  const { data: requirementDistrictOptions = [] } = useMasterOptions(
    "DISTRICT",
    landStateId,
    !!landStateId
  );
  const requirementDistrictLabel =
    getMasterLabel(requirementDistrictOptions, reqDistrictId) ||
    valueOrNA(land.district);
  const { data: requirementBlockOptions = [] } = useMasterOptions(
    "BLOCK",
    reqDistrictId,
    !!reqDistrictId
  );
  const requirementBlockLabel =
    getMasterLabel(requirementBlockOptions, reqBlockId) ||
    valueOrNA(land.block);
  const requirementStateLabel =
    getMasterLabel(stateOptions, land.state) || valueOrNA(land.state);
  const requirementCountryLabel =
    getMasterLabel(countryOptions, land.country) || valueOrNA(land.country);
  const corpStateLabel =
    getMasterLabel(stateOptions, corpStateId) || valueOrNA(company?.corp?.state || company?.corp?.stateId);
  const corpCountryLabel =
    getMasterLabel(countryOptions, company?.corp?.country) || valueOrNA(company?.corp?.country);

  // BUSINESS RULE: show only persisted SB ID; do not reconstruct from form fields.
  const uniqueBusinessIdValue = String(draft.ubuId || "").trim();

  const getNicLabel = (value: any) =>
    valueOrNA(
      (nicCodes || []).find((opt) => String(opt.value) === String(value))?.label ?? value
    );
  const getSectorLabel = (value: any) =>
    valueOrNA(
      (serviceSectors || []).find((sector: any) => String(sector.id) === String(value))?.name ?? value
    );
  const baseApiUrl = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');
  const authPhoto = authorized?.photo
    ? String(authorized.photo).startsWith('http')
      ? String(authorized.photo)
      : String(authorized.photo).startsWith('/')
        ? `${baseApiUrl}${authorized.photo}`
      : `${baseApiUrl}/${authorized.photo}`
    : '';
  const unitLabel = valueOrNA(draft.unitName || company?.name || company?.corp?.name);
  const formatOfficePhone = (std?: string, office?: string) => `${std || '-'} / ${office || '-'}`;
  const formatMobileNumber = (countryCode?: string, mobile?: string) =>
    `${countryCode ? `${countryCode} ` : ''}${mobile || '-'}`;
  const promoterRows = promoters.map((item: any, index: number) => [
    index + 1,
    formatYesNo(item.foreign_national),
    valueOrNA(item.name),
    valueOrNA(item.aadhaar),
    valueOrNA(item.dob),
    formatWordValue(item.designation),
    valueOrNA(item.net_worth),
    valueOrNA(item.experience),
    formatWordValue(item.gender),
    valueOrNA(item.address),
    formatOfficePhone(item.std_code, item.office_phone),
    formatMobileNumber(item.country_code, item.mobile),
    formatWordValue(item.category),
    valueOrNA(item.email),
    renderDocumentLink(item.photo, baseApiUrl, 'Photo'),
    renderDocumentLink(item.it_return, baseApiUrl, 'IT Return'),
  ]);

  return (
    <div className="bg-white rounded shadow-sm p-3 mb-4">
        <div className="row align-items-center">
          <div className="col-lg-10">
            <InfoTable
              borderless
              rows={[
                {
                  label: "Unique Business ID",
                  value: uniqueBusinessIdValue || "Not Generated Yet",
                },
                {
                  label: "Status",
                  value: formatWorkflowStatus(draft.status),
                },
                {
                  label: "Apply Date",
                  value: formatDateTime(
                    draft.submittedOn ||
                      draft.applicationCreatedDate ||
                      draft.applicationUpdatedDateTime
                  ),
                },
              ]}
            />
          </div>
          <div className="col-lg-2 text-center">
            {authPhoto ? (
              <img
                src={authPhoto}
                alt="Authorized Person"
                className="img-fluid rounded shadow-sm"
                style={{ maxHeight: "150px" }}
              />
            ) : (
              <div className="border rounded p-3 text-muted">Authorized Photo</div>
            )}
          </div>
        </div>

      <Section title="Company Details">
        <InfoTable
          rows={[
            {
              label: "Company",
              value: valueOrNA(company.name || company?.corp?.name || draft.unitName),
              label2: "Unit",
              value2: unitLabel,
            },
            {
              label: "Primary Activity",
              value:
                company.primary_activity && company.primary_activity !== ""
                  ? capitalizeValue(company.primary_activity)
                  : valueOrNA(company.primary_activity),
              label2: "Proposal Type",
              value2:
                company.proposal_type && company.proposal_type !== ""
                  ? capitalizeValue(company.proposal_type)
                  : valueOrNA(company.proposal_type),
            },
            {
              label: "Constitution",
              value:
                company.constitution && company.constitution !== ""
                  ? capitalizeValue(company.constitution)
                  : valueOrNA(company.constitution),
              label2: "PAN",
              value2: valueOrNA(company.pan),
            },
            {
              label: "CIN",
              value: valueOrNA(company.cin),
            },
          ]}
        />
      </Section>

      <Section title="Corporate Address">
        <InfoTable
          rows={[
            {
              label: "Address 1",
              value: valueOrNA(company?.corp?.address1),
              label2: "Address 2",
              value2: valueOrNA(company?.corp?.address2),
            },
            {
              label: "City",
              value: valueOrNA(company?.corp?.city),
              label2: "Block",
              value2: corpBlockLabel,
            },
            {
              label: "District",
              value: corpDistrictLabel,
              label2: "State",
              value2: corpStateLabel,
            },
            {
              label: "Country",
              value: corpCountryLabel,
              label2: "Pin Code",
              value2: valueOrNA(company?.corp?.pincode),
            },
            {
              label: "Email",
              value: valueOrNA(company?.corp?.email || company.email),
              label2: "Mobile",
              value2: valueOrNA(company?.corp?.mobile || company.mobile),
            },
          ]}
        />
      </Section>

      <Section title="Authorised Person">
        <InfoTable
          rows={[
            {
              label: "Name",
              value: valueOrNA(authorized.name),
              label2: "Designation",
              value2: valueOrNA(authorized.designation),
            },
            {
              label: "Mobile",
              value: valueOrNA(authorized.mobile),
              label2: "Email",
              value2: valueOrNA(authorized.email),
            },
          ]}
        />
      </Section>

      <Section title="Promoters">
        {promoterRows.length ? (
          <DataTable
            headers={[
              "S.No.",
              "Foreign National",
              "Name",
              "Aadhaar No",
              "Date of Birth",
              "Designation",
              "Net Worth (INR)",
              "Experience (Years)",
              "Gender",
              "Address",
              "STD / Office Phone",
              "Mobile",
              "Category",
              "Email",
              "Photo",
              "IT Return",
            ]}
            rows={promoterRows}
            headerAlignments={[
              "center",
              "center",
              "center",
              "center",
              "center",
              "center",
              "center",
              "center",
              "center",
              "center",
              "center",
              "center",
              "center",
              "center",
              "center",
              "center",
            ]}
            rowAlignments={[
              "center",
              "center",
              "start",
              "center",
              "center",
              "start",
              "end",
              "center",
              "center",
              "start",
              "start",
              "start",
              "start",
              "start",
              "center",
              "center",
            ]}
          />
        ) : (
          <div className="text-muted small">No promoters added yet.</div>
        )}
      </Section>

      <Section title="Project Requirement">
        <InfoTable
          rows={[
            {
              label: "District",
              value: requirementDistrictLabel,
              label2: "Block",
              value2: requirementBlockLabel,
            },
            {
              label: "State",
              value: requirementStateLabel,
              label2: "Country",
              value2: requirementCountryLabel,
            },
            {
              label: "Requirement Type",
              value: requirementTypeLabel,
              label2: "Land Required (Acres)",
              value2: valueOrNA(land.area),
            },
            {
              label: "Ownership Nature",
              value:
                land.ownership_nature && land.ownership_nature !== ""
                  ? capitalizeValue(land.ownership_nature)
                  : valueOrNA(land.ownership_nature),
            },
          ]}
        />
      </Section>

      <Section title="Utility Requirement">
        <InfoTable
          rows={[
            {
              label: "Water Source",
              value: formatWordValue(utilityDetails[0]?.source),
              label2: "Industrial Consumption",
              value2: valueOrNA(utilityDetails[0]?.industrial_consumption),
            },
            {
              label: "Electricity Source",
              value: formatWordValue(electricityDetails[0]?.source),
              label2: "Annual Consumption (KW)",
              value2: valueOrNA(electricityDetails[0]?.annual_consumption),
            },
          ]}
        />
      </Section>

      <Section title="Proposed Capacity">
        <DataTable
          headers={["S.No.", "Activity", "Sector", "Cap (Qty)", "Unit"]}
          rows={capacityItems.map((item: any, idx: number) => [
            idx + 1,
            getNicLabel(item.activity_nic),
            getSectorLabel(item.sector),
            valueOrNA(item.proposed_capacity),
            item.unit_type ? capitalizeValue(item.unit_type) : valueOrNA(item.unit_type),
          ])}
          headerAlignments={["center", "center", "center", "center", "center"]}
          rowAlignments={["center", "start", "start", "start", "start"]}
        />
      </Section>

      <Section title="Product Details">
        <DataTable
          headers={["S.No.", "Product/HSN", "Description", "Capacity", "Unit"]}
          rows={productItems.map((item: any, idx: number) => [
            idx + 1,
            valueOrNA(item.product_hsn),
            valueOrNA(item.product_description),
            valueOrNA(item.annual_capacity),
            item.product_unit ? capitalizeValue(item.product_unit) : valueOrNA(item.product_unit),
          ])}
          headerAlignments={["center", "center", "center", "center", "center"]}
          rowAlignments={["center", "start", "start", "start", "start"]}
        />
      </Section>

      <Section title="Finance Details">
        <DataTable
          headers={["Particular", "Value"]}
          rows={[
            ["Land", valueOrNA(finance?.cost?.land)],
            ["Building", valueOrNA(finance?.cost?.building)],
            ["Plant & Machinery", valueOrNA(finance?.cost?.plant)],
            ["Work Capital Margin", valueOrNA(finance?.cost?.working_capital)],
            ["Contingency", valueOrNA(finance?.cost?.contingency)],
            ["Others", valueOrNA(finance?.cost?.others)],
            ["Total", valueOrNA(finance?.cost?.total)],
            ["Project Category", valueOrNA(finance?.project_category)],
          ]}
        />
      </Section>

    </div>
  );
}
