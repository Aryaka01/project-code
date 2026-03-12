"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "@/navigation";
import { useServices } from "@/hooks/master/useServices";
import { useProjectStatusCafOptions } from "@/hooks/investor/useProjectStatusCafOptions";
import { useTranslations } from "next-intl";

export default function UnifiedApplicationPage() {
  const router = useRouter();
  const t = useTranslations("DepartmentService");
  const [selectedCAF, setSelectedCAF] = useState("");
  const [cafError, setCafError] = useState("");
  const [serviceError, setServiceError] = useState("");

  const { data: projectStatusCafData = [] } = useProjectStatusCafOptions();

  const cafList = useMemo(
    () =>
      projectStatusCafData.map((item) => ({
        id: String(item.submissionId),
        name: item.label || `${item.unitName || "CAF"} - ${item.submissionId}`,
      })),
    [projectStatusCafData]
  );

  const { data: servicesData = [] } = useServices({
    isActive: true,
    departmentIds: [23, 8, 4, 5, 11, 9, 3],
    swcsServiceIds: [11, 39, 23, 41, 2, 309, 42],
  });

  type ServiceRow = {
    id: number;
    serviceId: string;
    departmentId: number;
    department: string;
    service: string;
    stage: string;
  };

  const services = useMemo(
    () =>
      servicesData.map(
        (srv: {
          id: number;
          service_id?: string;
          department_id?: number;
          department_name?: string;
          service_name?: string;
        }) => ({
        id: srv.id,
        serviceId: String(srv.service_id ?? srv.id),
        departmentId: Number(srv.department_id ?? 0),
        department: srv.department_name ?? "-",
        service: srv.service_name ?? "-",
        stage: "Pre-Establishment",
      })
    ),
    [servicesData]
  );

  const [checkedServices, setCheckedServices] = useState<number[]>([]);

  useEffect(() => {
    if (services.length && checkedServices.length === 0) {
      setCheckedServices(services.map((s: { id: number }) => s.id));
    }
  }, [services, checkedServices.length]);

  useEffect(() => {
    if (!cafList.length) {
      if (selectedCAF !== "") {
        setSelectedCAF("");
      }
      return;
    }

    if (selectedCAF && !cafList.some((caf) => caf.id === selectedCAF)) {
      setSelectedCAF("");
    }
  }, [cafList, selectedCAF]);

  function toggleService(id: number) {
    setCheckedServices((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const handleApplyNow = () => {
    let valid = true;
    if (!selectedCAF) {
      setCafError(t("cafRequired"));
      valid = false;
    } else {
      setCafError("");
    }
    if (checkedServices.length === 0) {
      setServiceError(t("selectAtLeastOneService"));
      valid = false;
    } else {
      setServiceError("");
    }
    if (!valid) return;

    const selectedServices = services
      .filter((srv: ServiceRow) => checkedServices.includes(srv.id))
      .map((srv: ServiceRow) => ({
        id: srv.id,
        serviceId: srv.serviceId,
        departmentId: srv.departmentId,
        department: srv.department,
        service: srv.service,
      }));

    const payload = { caf: selectedCAF, services: checkedServices, selectedServices };
    sessionStorage.setItem("unified-selection", JSON.stringify(payload));
    router.push("/investor/departmentservice/unifiedapplication");
  };

  return (
   <div className="max-w mx-auto">
      <div className="mb-6">
          {/* Heading */}
          <h3 className="text-2xl font-bold mb-6 pb-3 flex items-center gap-2">
            {t("pageTitle")}
          </h3>
          {/* CAF Dropdown */}
          <div className="mb-6">
            <label className="block mb-1 font-semibold">{t("selectCaf")}</label>
            <select
              className="w-full border border-gray-300 rounded-md px-4 py-2 shadow-sm focus:ring-2 focus:ring-[#e9090c]"
              value={selectedCAF}
              onChange={(e) => {
                setSelectedCAF(e.target.value);
                if (cafError) setCafError("");
              }}>
              <option value="">--Select CAF--</option>
              {cafList.map((caf) => (
                <option key={caf.id} value={caf.id}>
                  {caf.name}
                </option>
              ))}
            </select>
            {cafError && (
              <div className="text-red-600 text-sm mt-1">{cafError}</div>
            )}
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-md shadow-lg">
            <table className="min-w-full bg-white border border-gray-200 rounded-lg">
              <thead className="bg-[#e9090c] text-white font-semibold">
                <tr>
                  <th className="px-4 py-3 border">{t("serialNo")}</th>
                  <th className="px-4 py-3 border">{t("department")}</th>
                  <th className="px-4 py-3 border">{t("services")}</th>
                  <th className="px-4 py-3 border">{t("stage")}</th>
                  <th className="px-4 py-3 border text-center">{t("select")}</th>
                </tr>
              </thead>

              <tbody>
                {services.map((srv: ServiceRow, index: number) => (
                  <tr
                    key={srv.id}
                    className="hover:bg-[#ffe6e6] transition-colors"
                  >
                    <td className="px-4 py-3 border text-center">{index + 1}</td>
                    <td className="px-4 py-3 border">{srv.department}</td>
                    <td className="px-4 py-3 border">{srv.service}</td>
                    <td className="px-4 py-3 border">{t("preEstablishmentStage")}</td>
                    <td className="px-4 py-3 border text-center">
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-[#e9090c]"
                        checked={checkedServices.includes(srv.id)}
                        onChange={() => {
                          toggleService(srv.id);
                          if (serviceError) setServiceError("");
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {serviceError && (
              <div className="text-red-600 text-sm mt-2">{serviceError}</div>
            )}
          </div>
          {/* Apply Button */}
          <div className="text-right mt-6">
            <button
              onClick={handleApplyNow}
              className="bg-[#e9090c] hover:bg-red-700 text-white font-medium px-6 py-2 rounded-md shadow-md transition-all"
            >
              {t("applyNow")}
            </button>
          </div>
        </div>
    </div>
  );
}
