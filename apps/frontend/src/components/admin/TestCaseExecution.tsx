"use client";

import React, { useState, useRef } from "react";
import { GoogleGenAI, Type } from "@google/genai";
import * as XLSX from "xlsx";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect } from "react";
import {
  Upload,
  FileText,
  CheckCircle2,
  XCircle,
  Loader2,
  Download,
  AlertCircle,
  FileSpreadsheet,
  ArrowRight,
  RefreshCw,
  FileUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Initialize Gemini
const genAI = new GoogleGenAI({
  apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY || "",
});

interface TestCase {
  [key: string]: any;
  expectedStatus?: "Pass" | "Fail";
}

interface ValidationMetrics {
  total: number;
  passed: number;
  failed: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  confusionMatrix: {
    tp: number;
    tn: number;
    fp: number;
    fn: number;
  } | null;
  severityBreakdown: Record<string, number>;
  typeBreakdown: Record<string, number>;
}

interface ValidationResult {
  actualResult: string;
  status: "Pass" | "Fail";
  testingTime: string;
  defectId: string;
  severity: string;
  defectType: string;
  remarks: string;
}

export default function SRSJsonTestValidator() {
  const [dots, setDots] = useState("");
  const [srsText, setSrsText] = useState("");
  const [srsFileName, setSrsFileName] = useState("");
  const [jsonText, setJsonText] = useState("");
  const [jsonFileName, setJsonFileName] = useState("");
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [results, setResults] = useState<ValidationResult[]>([]);
  const [metrics, setMetrics] = useState<ValidationMetrics | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showMetrics, setShowMetrics] = useState(false);

  const excelInputRef = useRef<HTMLInputElement>(null);
  const srsPdfInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isProcessing) {
      setDots("");
      return;
    }

    const interval = setInterval(() => {
      setDots((prev) => {
        if (prev === "...") return "";
        return prev + ".";
      });
    }, 800);

    return () => clearInterval(interval);
  }, [isProcessing]);

  const COLORS = {
    primary: "#F6E600",
    lightGray: "#E5E5EA",
    secondLightGray: "#C7C7D1",
    faintReadableGray: "#7A7A85",
    mediumGray: "#3A3A45",
    white: "#FFFFFF",
    softYellow: "#FFFDE7",
    softYellow2: "#FFF9C4",
    redBg: "#FFF1F2",
    redBorder: "#FECDD3",
    redText: "#BE123C",
    greenSoft: "#ECFDF5",
    greenBorder: "#A7F3D0",
    greenText: "#047857",
    gradientStart: "#FFFFFF",
    gradientEnd: "#FFF6BF",
  };

  const handleSrsPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      setError("Please upload a valid PDF file for the SRS.");
      return;
    }

    setSrsFileName(file.name);
    setIsProcessing(true);
    setError(null);

    try {
      const pdfjsModule = await import("pdfjs-dist");
      const pdfjsLib = (pdfjsModule as any).default || pdfjsModule;

      if (!pdfjsLib || typeof pdfjsLib.getDocument !== "function") {
        throw new Error(
          "PDF library failed to load correctly. Please try again.",
        );
      }

      const version = pdfjsLib.version || "5.5.207";
      if (pdfjsLib.GlobalWorkerOptions) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${version}/build/pdf.worker.min.mjs`;
      }

      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({
        data: arrayBuffer,
        useSystemFonts: true,
      });

      const pdf = await loadingTask.promise;
      if (!pdf) {
        throw new Error("Failed to load PDF document.");
      }

      let fullText = "";

      for (let i = 1; i <= pdf.numPages; i++) {
        try {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();

          if (textContent && Array.isArray(textContent.items)) {
            const pageText = textContent.items
              .map((item: any) => {
                if (item && typeof item.str === "string") return item.str;
                return "";
              })
              .join(" ");
            fullText += pageText + "\n";
          }
        } catch (pageErr) {
          console.warn(`Failed to extract text from page ${i}`, pageErr);
        }
      }

      const trimmedText = fullText.trim();
      if (!trimmedText) {
        throw new Error(
          "The PDF appears to be empty or contains only images/scanned text.",
        );
      }

      setSrsText(trimmedText);
      setError(null);
    } catch (err: any) {
      console.error("PDF Processing Error:", err);
      setError(
        "PDF Error: " +
          (err.message ||
            "An unexpected error occurred while reading the PDF."),
      );
    } finally {
      setIsProcessing(false);
      if (e.target) e.target.value = "";
    }
  };

  const handleJsonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isJsonFile =
      file.type === "application/json" ||
      file.name.toLowerCase().endsWith(".json");

    if (!isJsonFile) {
      setError("Please upload a valid JSON file.");
      return;
    }

    setJsonFileName(file.name);
    setIsProcessing(true);
    setError(null);

    try {
      const rawText = await file.text();

      if (!rawText.trim()) {
        throw new Error("The JSON file is empty.");
      }

      const parsedJson = JSON.parse(rawText);
      const formattedJson = JSON.stringify(parsedJson, null, 2);

      setJsonText(formattedJson);
      setError(null);
    } catch (err: any) {
      console.error("JSON Processing Error:", err);
      setError(
        "JSON Error: " +
          (err.message ||
            "An unexpected error occurred while reading the JSON file."),
      );
    } finally {
      setIsProcessing(false);
      if (e.target) e.target.value = "";
    }
  };

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();

    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws) as any[];

        const processedData = data.map((row) => {
          const expectedKey = Object.keys(row).find(
            (key) =>
              /expected|target|status|result/i.test(key) &&
              /pass|fail/i.test(String(row[key])),
          );

          if (expectedKey) {
            const val = String(row[expectedKey]).toLowerCase();
            row.expectedStatus = val.includes("pass") ? "Pass" : "Fail";
          }

          return row;
        });

        setTestCases(processedData as TestCase[]);
        setError(null);
      } catch (err) {
        setError(
          "Failed to parse Excel file. Please ensure it is a valid .xlsx or .xls file.",
        );
      }
    };

    reader.readAsBinaryString(file);
  };

  const validateTestCases = async () => {
    if (!srsText || !jsonText || testCases.length === 0) {
      setError(
        "Please upload SRS PDF, JSON file, and Excel test cases before validation.",
      );
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    setError(null);

    const newResults: ValidationResult[] = new Array(testCases.length);
    const BATCH_SIZE = 5;
    const CONCURRENT_BATCHES = 3;

    try {
      const model = "gemini-3.1-flash-lite-preview";

      const batches = [];
      for (let i = 0; i < testCases.length; i += BATCH_SIZE) {
        batches.push({
          data: testCases.slice(i, i + BATCH_SIZE),
          startIndex: i,
        });
      }

      let completedCount = 0;

      for (let i = 0; i < batches.length; i += CONCURRENT_BATCHES) {
        const currentBatches = batches.slice(i, i + CONCURRENT_BATCHES);

        await Promise.all(
          currentBatches.map(async (batchInfo) => {
            const batchIndices = Array.from(
              { length: batchInfo.data.length },
              (_, k) => batchInfo.startIndex + k,
            );

            try {
              const prompt = `
You are a professional QA Engineer.

Validate the following ${batchInfo.data.length} test cases using BOTH:
1. SRS (business requirements / expected behavior)
2. JSON data (actual structure / values / configuration)

SRS Content:
${srsText}

JSON Data:
${jsonText}

Test Cases to Validate:
${JSON.stringify(batchInfo.data, null, 2)}

Validation rules:
- First check whether the test case is supported by the SRS requirements.
- Then check whether the JSON supports or contradicts that requirement.
- Mark as Pass only when the test case is reasonably aligned with the SRS and the JSON does not contradict it.
- If the SRS requires something but the JSON is missing the needed field, value, structure, mapping, flag, or condition, mark as Fail.
- If the JSON contains something but the SRS does not support that requirement, mention that clearly.
- Do not assume anything not present in the SRS or JSON.
- Base your decision only on the uploaded SRS and JSON.

Return an array of results in strictly valid JSON format, where each object corresponds to the test case at the same index in the input list.

Each object must have:
- actualResult: A detailed explanation based on both SRS and JSON.
- status: Exactly "Pass" or "Fail".
- testingTime: Estimated time to execute manually in days (e.g., "0.1", "0.5").
- defectId: A unique ID if failed (e.g., "DEF-001"), otherwise empty string.
- severity: "Critical", "High", "Medium", "Low", or "N/A".
- defectType: "Functional", "UI", "Performance", "Security", "Data", or "N/A".
- remarks: Any additional notes or reasons for the status.
              `;

              const response = await genAI.models.generateContent({
                model,
                contents: [{ parts: [{ text: prompt }] }],
                config: {
                  responseMimeType: "application/json",
                  responseSchema: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        actualResult: { type: Type.STRING },
                        status: { type: Type.STRING, enum: ["Pass", "Fail"] },
                        testingTime: { type: Type.STRING },
                        defectId: { type: Type.STRING },
                        severity: { type: Type.STRING },
                        defectType: { type: Type.STRING },
                        remarks: { type: Type.STRING },
                      },
                      required: [
                        "actualResult",
                        "status",
                        "testingTime",
                        "defectId",
                        "severity",
                        "defectType",
                        "remarks",
                      ],
                    },
                  },
                },
              });

              const resultText = response.text || "[]";
              const batchResults = JSON.parse(resultText) as ValidationResult[];

              batchResults.forEach((res, idx) => {
                if (batchIndices[idx] !== undefined) {
                  newResults[batchIndices[idx]] = res;
                }
              });

              batchIndices.forEach((originalIdx) => {
                if (!newResults[originalIdx]) {
                  newResults[originalIdx] = {
                    actualResult: "Error: No result returned",
                    status: "Fail",
                    testingTime: "0",
                    defectId: "ERR",
                    severity: "N/A",
                    defectType: "N/A",
                    remarks: "AI skipped this item.",
                  };
                }
              });
            } catch (innerErr: any) {
              console.error(
                `Error validating batch starting at ${batchInfo.startIndex}:`,
                innerErr,
              );
              batchIndices.forEach((idx) => {
                newResults[idx] = {
                  actualResult: "Error during batch validation",
                  status: "Fail",
                  testingTime: "0",
                  defectId: "ERR",
                  severity: "N/A",
                  defectType: "N/A",
                  remarks: innerErr.message || "Unknown error",
                };
              });
            }

            completedCount += batchInfo.data.length;
            setProgress(
              Math.min(
                100,
                Math.round((completedCount / testCases.length) * 100),
              ),
            );
          }),
        );
      }

      const finalResults = newResults.filter(Boolean);
      setResults(finalResults);
      calculateMetrics(finalResults);
    } catch (err: any) {
      console.error(err);
      setError(
        "An error occurred during validation: " +
          (err.message || "Unknown error"),
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const calculateMetrics = (validationResults: ValidationResult[]) => {
    const total = validationResults.length;
    const passed = validationResults.filter((r) => r.status === "Pass").length;
    const failed = total - passed;
    const accuracy = total > 0 ? (passed / total) * 100 : 0;

    const severityBreakdown: Record<string, number> = {};
    const typeBreakdown: Record<string, number> = {};

    validationResults.forEach((r) => {
      severityBreakdown[r.severity] = (severityBreakdown[r.severity] || 0) + 1;
      typeBreakdown[r.defectType] = (typeBreakdown[r.defectType] || 0) + 1;
    });

    let cm = null;
    let precision = 0;
    let recall = 0;
    let f1Score = 0;

    const hasExpected = testCases.some((tc) => tc.expectedStatus);
    if (hasExpected) {
      let tp = 0,
        tn = 0,
        fp = 0,
        fn = 0;

      testCases.forEach((tc, i) => {
        const actual = validationResults[i]?.status;
        const expected = tc.expectedStatus;
        if (!actual || !expected) return;

        if (expected === "Pass" && actual === "Pass") tp++;
        if (expected === "Fail" && actual === "Fail") tn++;
        if (expected === "Fail" && actual === "Pass") fp++;
        if (expected === "Pass" && actual === "Fail") fn++;
      });

      cm = { tp, tn, fp, fn };
      precision = tp + fp > 0 ? tp / (tp + fp) : 0;
      recall = tp + fn > 0 ? tp / (tp + fn) : 0;
      f1Score =
        precision + recall > 0
          ? (2 * precision * recall) / (precision + recall)
          : 0;
    }

    setMetrics({
      total,
      passed,
      failed,
      accuracy,
      precision,
      recall,
      f1Score,
      confusionMatrix: cm,
      severityBreakdown,
      typeBreakdown,
    });

    setShowMetrics(true);
  };

  const downloadExcel = () => {
    if (results.length === 0 || results.length !== testCases.length) {
      setError("Results are not ready or mismatch with test cases.");
      return;
    }

    const combinedData = testCases.map((tc, index) => {
      const res = results[index];
      if (!res) return tc;

      return {
        ...tc,
        "Actual Result": res.actualResult || "",
        "Pass/Failed": res.status || "",
        "Testing Time (Days)": res.testingTime || "",
        "Man Days/Defect ID": res.defectId || "",
        "Defect Severity": res.severity || "",
        "Defect Type": res.defectType || "",
        Remarks: res.remarks || "",
      };
    });

    const ws = XLSX.utils.json_to_sheet(combinedData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Validation Results");
    XLSX.writeFile(wb, `Validated_${fileName || "TestCases"}.xlsx`);
  };

  const reset = () => {
    setSrsText("");
    setSrsFileName("");
    setJsonText("");
    setJsonFileName("");
    setTestCases([]);
    setResults([]);
    setMetrics(null);
    setShowMetrics(false);
    setFileName("");
    setError(null);
    setProgress(0);

    if (excelInputRef.current) excelInputRef.current.value = "";
    if (srsPdfInputRef.current) srsPdfInputRef.current.value = "";
    if (jsonInputRef.current) jsonInputRef.current.value = "";
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        padding: "16px",
      }}
    >
      <div style={{ maxWidth: "1280px", margin: "0 auto" }}>
        <header style={{ marginBottom: "48px", textAlign: "center" }}>
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 14px",
              borderRadius: "9999px",
              backgroundColor: COLORS.softYellow,
              color: COLORS.mediumGray,
              fontSize: "12px",
              fontWeight: 600,
              marginBottom: "16px",
              border: `1px solid ${COLORS.primary}`,
              boxShadow: "0 6px 18px rgba(58,58,69,0.08)",
            }}
          >
            <CheckCircle2
              style={{
                width: "12px",
                height: "12px",
                color: COLORS.mediumGray,
              }}
            />
            AI-Powered QA Automation
          </motion.div>

          <h1
            style={{
              fontSize: "48px",
              fontWeight: 800,
              letterSpacing: "-0.03em",
              color: COLORS.mediumGray,
              marginBottom: "16px",
              lineHeight: 1.1,
            }}
          >
            SRS + JSON Test Validator
          </h1>

          <p
            style={{
              color: COLORS.faintReadableGray,
              maxWidth: "768px",
              margin: "0 auto",
              fontSize: "15px",
              lineHeight: 1.7,
            }}
          >
            Upload SRS PDF, JSON data, and Test Case Excel to validate test
            cases using both requirement logic and actual data/configuration.
          </p>
        </header>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
            gap: "32px",
            marginBottom: "48px",
          }}
        >
          {/* Step 1: SRS */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "16px",
              background: "linear-gradient(135deg, #FFFFFF 0%, #FFFBEA 100%)",
              border: `1px solid ${COLORS.secondLightGray}`,
              borderRadius: "24px",
              padding: "24px",
              boxShadow: "0 12px 30px rgba(58,58,69,0.08)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "8px",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: "8px" }}
              >
                <div
                  style={{
                    width: "40px",
                    height: "40px",
                    borderRadius: "9999px",
                    backgroundColor: COLORS.primary,
                    color: COLORS.mediumGray,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 800,
                    fontSize: "14px",
                    boxShadow: "0 8px 18px rgba(246,230,0,0.35)",
                  }}
                >
                  1
                </div>
                <h2
                  style={{
                    fontSize: "22px",
                    fontWeight: 700,
                    color: COLORS.mediumGray,
                    margin: 0,
                  }}
                >
                  SRS PDF
                </h2>
              </div>

              <button
                onClick={() => srsPdfInputRef.current?.click()}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 16px",
                  borderRadius: "12px",
                  border: `1px solid ${COLORS.primary}`,
                  backgroundColor: COLORS.primary,
                  color: COLORS.mediumGray,
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                  boxShadow: "0 10px 24px rgba(246,230,0,0.28)",
                  transition: "all 0.2s ease",
                }}
              >
                <FileUp style={{ width: "14px", height: "14px" }} />
                Upload PDF
              </button>

              <input
                type="file"
                ref={srsPdfInputRef}
                onChange={handleSrsPdfUpload}
                accept="application/pdf"
                className="hidden"
              />
            </div>

            {srsFileName && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "12px 14px",
                  borderRadius: "16px",
                  backgroundColor: COLORS.softYellow,
                  border: `1px solid ${COLORS.primary}`,
                  color: COLORS.faintReadableGray,
                  fontSize: "12px",
                  fontWeight: 500,
                }}
              >
                <FileText
                  style={{
                    width: "14px",
                    height: "14px",
                    color: COLORS.faintReadableGray,
                  }}
                />
                Loaded from:{" "}
                <span style={{ fontWeight: 700, color: COLORS.mediumGray }}>
                  {srsFileName}
                </span>
                <button
                  onClick={() => {
                    setSrsFileName("");
                    setSrsText("");
                  }}
                  style={{
                    marginLeft: "auto",
                    color: COLORS.faintReadableGray,
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  <XCircle style={{ width: "14px", height: "14px" }} />
                </button>
              </div>
            )}

            <div style={{ position: "relative" }}>
              <textarea
                value={srsText}
                onChange={(e) => setSrsText(e.target.value)}
                placeholder="Paste your SRS content here or upload a PDF..."
                style={{
                  width: "100%",
                  height: "280px",
                  padding: "16px",
                  borderRadius: "18px",
                  border: `1px solid ${COLORS.secondLightGray}`,
                  backgroundColor: COLORS.white,
                  outline: "none",
                  resize: "none",
                  fontFamily: "sans-serif",
                  fontSize: "14px",
                  lineHeight: 1.7,
                  color: COLORS.mediumGray,
                  boxSizing: "border-box",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  bottom: "16px",
                  right: "16px",
                  color: COLORS.faintReadableGray,
                  fontSize: "12px",
                  pointerEvents: "none",
                }}
              >
                {srsText.length} characters
              </div>
            </div>
          </motion.div>

          {/* Step 2: JSON */}
          <motion.div
            initial={{ opacity: 0, x: 0 }}
            animate={{ opacity: 1, x: 0 }}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "16px",
              background: "linear-gradient(135deg, #FFFFFF 0%, #FFFBEA 100%)",
              border: `1px solid ${COLORS.secondLightGray}`,
              borderRadius: "24px",
              padding: "24px",
              boxShadow: "0 12px 30px rgba(58,58,69,0.08)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "8px",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: "8px" }}
              >
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "9999px",
                    backgroundColor: COLORS.primary,
                    color: COLORS.mediumGray,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 800,
                    fontSize: "14px",
                    boxShadow: "0 8px 18px rgba(246,230,0,0.35)",
                  }}
                >
                  2
                </div>
                <h2
                  style={{
                    fontSize: "22px",
                    fontWeight: 700,
                    color: COLORS.mediumGray,
                    margin: 0,
                  }}
                >
                  JSON Data
                </h2>
              </div>

              <button
                onClick={() => jsonInputRef.current?.click()}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 16px",
                  borderRadius: "12px",
                  border: `1px solid ${COLORS.primary}`,
                  backgroundColor: COLORS.primary,
                  color: COLORS.mediumGray,
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                  boxShadow: "0 10px 24px rgba(246,230,0,0.28)",
                  transition: "all 0.2s ease",
                }}
              >
                <FileUp style={{ width: "14px", height: "14px" }} />
                Upload JSON
              </button>

              <input
                type="file"
                ref={jsonInputRef}
                onChange={handleJsonUpload}
                accept=".json,application/json"
                className="hidden"
              />
            </div>

            {jsonFileName && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "12px 14px",
                  borderRadius: "16px",
                  backgroundColor: COLORS.softYellow,
                  border: `1px solid ${COLORS.primary}`,
                  color: COLORS.faintReadableGray,
                  fontSize: "12px",
                  fontWeight: 500,
                }}
              >
                <FileText
                  style={{
                    width: "14px",
                    height: "14px",
                    color: COLORS.faintReadableGray,
                  }}
                />
                Loaded from:{" "}
                <span style={{ fontWeight: 700, color: COLORS.mediumGray }}>
                  {jsonFileName}
                </span>
                <button
                  onClick={() => {
                    setJsonFileName("");
                    setJsonText("");
                  }}
                  style={{
                    marginLeft: "auto",
                    color: COLORS.faintReadableGray,
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  <XCircle style={{ width: "14px", height: "14px" }} />
                </button>
              </div>
            )}

            <div style={{ position: "relative" }}>
              <textarea
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                placeholder="Paste your JSON content here or upload a JSON file..."
                style={{
                  width: "100%",
                  height: "280px",
                  padding: "16px",
                  borderRadius: "18px",
                  border: `1px solid ${COLORS.secondLightGray}`,
                  backgroundColor: COLORS.white,
                  outline: "none",
                  resize: "none",
                  fontFamily: "sans-serif",
                  fontSize: "14px",
                  lineHeight: 1.7,
                  color: COLORS.mediumGray,
                  boxSizing: "border-box",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  bottom: "16px",
                  right: "16px",
                  color: COLORS.faintReadableGray,
                  fontSize: "12px",
                  pointerEvents: "none",
                }}
              >
                {jsonText.length} characters
              </div>
            </div>
          </motion.div>

          {/* Step 3: Excel */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "16px",
              background: "linear-gradient(135deg, #FFFFFF 0%, #FFFBEA 100%)",
              border: `1px solid ${COLORS.secondLightGray}`,
              borderRadius: "24px",
              padding: "24px",
              boxShadow: "0 12px 30px rgba(58,58,69,0.08)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginBottom: "8px",
              }}
            >
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "9999px",
                  backgroundColor: COLORS.primary,
                  color: COLORS.mediumGray,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 800,
                  fontSize: "14px",
                  boxShadow: "0 8px 18px rgba(246,230,0,0.35)",
                }}
              >
                3
              </div>
              <h2
                style={{
                  fontSize: "22px",
                  fontWeight: 700,
                  color: COLORS.mediumGray,
                  margin: 0,
                }}
              >
                Test Case Excel
              </h2>
            </div>

            <div
              onClick={() => excelInputRef.current?.click()}
              style={{
                flex: 1,
                minHeight: "280px",
                border: `2px dashed ${testCases.length > 0 ? COLORS.primary : COLORS.secondLightGray}`,
                borderRadius: "20px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "32px",
                cursor: "pointer",
                transition: "all 0.2s ease",
                backgroundColor:
                  testCases.length > 0 ? COLORS.softYellow : COLORS.white,
              }}
            >
              <input
                type="file"
                ref={excelInputRef}
                onChange={handleExcelUpload}
                accept=".xlsx, .xls"
                className="hidden"
              />

              {testCases.length > 0 ? (
                <div style={{ textAlign: "center" }}>
                  <div
                    style={{
                      width: "64px",
                      height: "64px",
                      borderRadius: "18px",
                      backgroundColor: COLORS.primary,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      margin: "0 auto 16px",
                      boxShadow: "0 10px 20px rgba(246,230,0,0.25)",
                    }}
                  >
                    <FileSpreadsheet
                      style={{
                        width: "32px",
                        height: "32px",
                        color: COLORS.mediumGray,
                      }}
                    />
                  </div>
                  <p
                    style={{
                      fontWeight: 700,
                      color: COLORS.mediumGray,
                      marginBottom: "4px",
                    }}
                  >
                    {fileName}
                  </p>
                  <p
                    style={{
                      fontSize: "14px",
                      color: COLORS.faintReadableGray,
                      fontWeight: 600,
                    }}
                  >
                    {testCases.length} Test Cases Loaded
                  </p>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setTestCases([]);
                      setFileName("");
                      if (excelInputRef.current)
                        excelInputRef.current.value = "";
                    }}
                    style={{
                      marginTop: "16px",
                      fontSize: "12px",
                      color: COLORS.mediumGray,
                      textDecoration: "underline",
                      background: "transparent",
                      border: "none",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    Change file
                  </button>
                </div>
              ) : (
                <div style={{ textAlign: "center" }}>
                  <div
                    style={{
                      width: "64px",
                      height: "64px",
                      borderRadius: "18px",
                      backgroundColor: COLORS.lightGray,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      margin: "0 auto 16px",
                    }}
                  >
                    <Upload
                      style={{
                        width: "32px",
                        height: "32px",
                        color: COLORS.faintReadableGray,
                      }}
                    />
                  </div>
                  <p
                    style={{
                      fontWeight: 700,
                      color: COLORS.mediumGray,
                      marginBottom: "4px",
                    }}
                  >
                    Upload Test Cases
                  </p>
                  <p
                    style={{
                      fontSize: "14px",
                      color: COLORS.faintReadableGray,
                    }}
                  >
                    Click or drag and drop .xlsx file
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "16px",
            marginBottom: "48px",
          }}
        >
          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 16px",
                  borderRadius: "12px",
                  backgroundColor: COLORS.redBg,
                  color: COLORS.redText,
                  fontSize: "14px",
                  border: `1px solid ${COLORS.redBorder}`,
                }}
              >
                <AlertCircle style={{ width: "16px", height: "16px" }} />
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          <button
            onClick={validateTestCases}
            disabled={
              isProcessing || !srsText || !jsonText || testCases.length === 0
            }
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              gap: "12px",
              overflow: "hidden",
              padding: "16px 32px",
              borderRadius: "18px",
              fontWeight: 800,
              fontSize: "20px",
              backgroundColor:
                isProcessing || !srsText || !jsonText || testCases.length === 0
                  ? COLORS.secondLightGray
                  : COLORS.primary,

              color:
                isProcessing || !srsText || !jsonText || testCases.length === 0
                  ? COLORS.faintReadableGray
                  : COLORS.mediumGray,
              cursor:
                isProcessing || !srsText || !jsonText || testCases.length === 0
                  ? "not-allowed"
                  : "pointer",
              border: "none",
              boxShadow:
                isProcessing || !srsText || !jsonText || testCases.length === 0
                  ? "none"
                  : "0 18px 36px rgba(246,230,0,0.28)",
              transition: "all 0.2s ease",
            }}
          >
            {isProcessing ? (
              <>
                <span style={{ fontWeight: 700 }}>
                  Processing
                  <span
                    style={{
                      display: "inline-block",
                      width: "24px", // 👈 fixed width for dots
                      textAlign: "left",
                    }}
                  >
                    {dots}
                  </span>
                </span>

                <span style={{ fontSize: "14px", fontWeight: 600 }}>
                  {progress}%
                </span>
              </>
            ) : (
              <>
                Start Validation
                <ArrowRight style={{ width: "20px", height: "20px" }} />
              </>
            )}
            {isProcessing && (
              <motion.div
                style={{
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  height: "10px",
                  backgroundColor: "rgba(246,230,0,0.8)",
                }}
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
              />
            )}
          </button>
        </div>

        <AnimatePresence>
          {showMetrics && metrics && (
            <motion.section
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              style={{
                marginBottom: "48px",
                display: "flex",
                flexDirection: "column",
                gap: "32px",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(1, minmax(0, 1fr))",
                  gap: "16px",
                }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "16px",
                  }}
                >
                  {[
                    {
                      label: "Accuracy",
                      value: `${metrics.accuracy.toFixed(1)}%`,
                      color: COLORS.mediumGray,
                    },
                    {
                      label: "Total Cases",
                      value: metrics.total,
                      color: COLORS.mediumGray,
                    },
                    {
                      label: "Passed",
                      value: metrics.passed,
                      color: COLORS.greenText,
                    },
                    {
                      label: "Failed",
                      value: metrics.failed,
                      color: COLORS.redText,
                    },
                  ].map((stat, i) => (
                    <div
                      key={i}
                      style={{
                        padding: "24px",
                        borderRadius: "22px",
                        backgroundColor: COLORS.white,
                        border: `1px solid ${COLORS.secondLightGray}`,
                        boxShadow: "0 8px 24px rgba(58,58,69,0.06)",
                      }}
                    >
                      <p
                        style={{
                          fontSize: "12px",
                          fontWeight: 800,
                          color: COLORS.faintReadableGray,
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                          marginBottom: "6px",
                        }}
                      >
                        {stat.label}
                      </p>
                      <p
                        style={{
                          fontSize: "32px",
                          fontWeight: 800,
                          color: stat.color,
                          margin: 0,
                        }}
                      >
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                  gap: "24px",
                }}
              >
                <div
                  style={{
                    padding: "32px",
                    borderRadius: "28px",
                    backgroundColor: COLORS.mediumGray,
                    color: COLORS.white,
                    position: "relative",
                    overflow: "hidden",
                  }}
                >
                  <div style={{ position: "relative", zIndex: 2 }}>
                    <h3
                      style={{
                        fontSize: "22px",
                        fontWeight: 800,
                        marginBottom: "24px",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                      }}
                    >
                      Confusion Matrix
                      {!metrics.confusionMatrix && (
                        <span
                          style={{
                            fontSize: "10px",
                            fontWeight: 500,
                            backgroundColor: "rgba(255,255,255,0.12)",
                            padding: "4px 8px",
                            borderRadius: "999px",
                            color: COLORS.lightGray,
                          }}
                        >
                          Requires "Expected Status" column
                        </span>
                      )}
                    </h3>

                    {metrics.confusionMatrix ? (
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                          gap: "16px",
                          maxWidth: "360px",
                          margin: "0 auto",
                        }}
                      >
                        <div
                          style={{
                            aspectRatio: "1 / 1",
                            borderRadius: "20px",
                            backgroundColor: "rgba(255,255,255,0.08)",
                            border: "1px solid rgba(255,255,255,0.12)",
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "16px",
                          }}
                        >
                          <span style={{ fontSize: "28px", fontWeight: 800 }}>
                            {metrics.confusionMatrix.tp}
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              opacity: 0.7,
                              textTransform: "uppercase",
                              letterSpacing: "0.08em",
                            }}
                          >
                            True Positive
                          </span>
                        </div>

                        <div
                          style={{
                            aspectRatio: "1 / 1",
                            borderRadius: "20px",
                            backgroundColor: "rgba(255,255,255,0.08)",
                            border: "1px solid rgba(255,255,255,0.12)",
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "16px",
                          }}
                        >
                          <span style={{ fontSize: "28px", fontWeight: 800 }}>
                            {metrics.confusionMatrix.fn}
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              opacity: 0.7,
                              textTransform: "uppercase",
                              letterSpacing: "0.08em",
                            }}
                          >
                            False Negative
                          </span>
                        </div>

                        <div
                          style={{
                            aspectRatio: "1 / 1",
                            borderRadius: "20px",
                            backgroundColor: "rgba(255,255,255,0.08)",
                            border: "1px solid rgba(255,255,255,0.12)",
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "16px",
                          }}
                        >
                          <span style={{ fontSize: "28px", fontWeight: 800 }}>
                            {metrics.confusionMatrix.fp}
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              opacity: 0.7,
                              textTransform: "uppercase",
                              letterSpacing: "0.08em",
                            }}
                          >
                            False Positive
                          </span>
                        </div>

                        <div
                          style={{
                            aspectRatio: "1 / 1",
                            borderRadius: "20px",
                            backgroundColor: "rgba(255,255,255,0.08)",
                            border: "1px solid rgba(255,255,255,0.12)",
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "16px",
                          }}
                        >
                          <span style={{ fontSize: "28px", fontWeight: 800 }}>
                            {metrics.confusionMatrix.tn}
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              opacity: 0.7,
                              textTransform: "uppercase",
                              letterSpacing: "0.08em",
                            }}
                          >
                            True Negative
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div
                        style={{
                          height: "192px",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          textAlign: "center",
                          color: COLORS.lightGray,
                          gap: "8px",
                        }}
                      >
                        <AlertCircle
                          style={{
                            width: "32px",
                            height: "32px",
                            opacity: 0.35,
                          }}
                        />
                        <p
                          style={{
                            fontSize: "14px",
                            maxWidth: "280px",
                            lineHeight: 1.6,
                          }}
                        >
                          Upload an Excel with an "Expected Status" column to
                          see detailed accuracy metrics.
                        </p>
                      </div>
                    )}

                    {metrics.confusionMatrix && (
                      <div
                        style={{
                          marginTop: "28px",
                          display: "grid",
                          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                          gap: "16px",
                          textAlign: "center",
                          borderTop: "1px solid rgba(255,255,255,0.12)",
                          paddingTop: "24px",
                        }}
                      >
                        <div>
                          <p
                            style={{
                              fontSize: "12px",
                              color: COLORS.lightGray,
                              marginBottom: "6px",
                            }}
                          >
                            Precision
                          </p>
                          <p
                            style={{
                              fontWeight: 800,
                              color: COLORS.primary,
                              margin: 0,
                            }}
                          >
                            {(metrics.precision * 100).toFixed(1)}%
                          </p>
                        </div>
                        <div>
                          <p
                            style={{
                              fontSize: "12px",
                              color: COLORS.lightGray,
                              marginBottom: "6px",
                            }}
                          >
                            Recall
                          </p>
                          <p
                            style={{
                              fontWeight: 800,
                              color: COLORS.primary,
                              margin: 0,
                            }}
                          >
                            {(metrics.recall * 100).toFixed(1)}%
                          </p>
                        </div>
                        <div>
                          <p
                            style={{
                              fontSize: "12px",
                              color: COLORS.lightGray,
                              marginBottom: "6px",
                            }}
                          >
                            F1 Score
                          </p>
                          <p
                            style={{
                              fontWeight: 800,
                              color: COLORS.primary,
                              margin: 0,
                            }}
                          >
                            {metrics.f1Score.toFixed(2)}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      position: "absolute",
                      bottom: "-48px",
                      right: "-48px",
                      width: "180px",
                      height: "180px",
                      borderRadius: "999px",
                      backgroundColor: "rgba(246,230,0,0.12)",
                      filter: "blur(28px)",
                      pointerEvents: "none",
                    }}
                  />
                </div>

                <div
                  style={{
                    padding: "32px",
                    borderRadius: "28px",
                    background:
                      "linear-gradient(135deg, #FFFFFF 0%, #FFFBEA 100%)",
                    border: `1px solid ${COLORS.secondLightGray}`,
                    boxShadow: "0 8px 24px rgba(58,58,69,0.06)",
                  }}
                >
                  <h3
                    style={{
                      fontSize: "22px",
                      fontWeight: 800,
                      color: COLORS.mediumGray,
                      marginBottom: "24px",
                    }}
                  >
                    Defect Distribution
                  </h3>

                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "24px",
                    }}
                  >
                    <div>
                      <p
                        style={{
                          fontSize: "12px",
                          fontWeight: 800,
                          color: COLORS.faintReadableGray,
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                          marginBottom: "12px",
                        }}
                      >
                        By Severity
                      </p>
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "8px",
                        }}
                      >
                        {Object.entries(metrics.severityBreakdown).map(
                          ([sev, count]) => (
                            <div
                              key={sev}
                              style={{
                                padding: "8px 12px",
                                borderRadius: "14px",
                                backgroundColor: COLORS.softYellow,
                                border: `1px solid ${COLORS.secondLightGray}`,
                                display: "flex",
                                alignItems: "center",
                                gap: "8px",
                              }}
                            >
                              <span
                                style={{
                                  width: "8px",
                                  height: "8px",
                                  borderRadius: "999px",
                                  backgroundColor:
                                    sev === "Critical"
                                      ? "#EF4444"
                                      : sev === "High"
                                        ? "#F97316"
                                        : sev === "Medium"
                                          ? "#FACC15"
                                          : COLORS.faintReadableGray,
                                }}
                              />
                              <span
                                style={{
                                  fontSize: "12px",
                                  fontWeight: 700,
                                  color: COLORS.mediumGray,
                                }}
                              >
                                {sev}
                              </span>
                              <span
                                style={{
                                  fontSize: "12px",
                                  color: COLORS.faintReadableGray,
                                }}
                              >
                                {count}
                              </span>
                            </div>
                          ),
                        )}
                      </div>
                    </div>

                    <div>
                      <p
                        style={{
                          fontSize: "12px",
                          fontWeight: 800,
                          color: COLORS.faintReadableGray,
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                          marginBottom: "12px",
                        }}
                      >
                        By Type
                      </p>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "12px",
                        }}
                      >
                        {Object.entries(metrics.typeBreakdown).map(
                          ([type, count]) => (
                            <div key={type}>
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  fontSize: "12px",
                                  marginBottom: "6px",
                                }}
                              >
                                <span
                                  style={{
                                    fontWeight: 600,
                                    color: COLORS.faintReadableGray,
                                  }}
                                >
                                  {type}
                                </span>
                                <span
                                  style={{
                                    fontWeight: 700,
                                    color: COLORS.mediumGray,
                                  }}
                                >
                                  {count}
                                </span>
                              </div>
                              <div
                                style={{
                                  height: "8px",
                                  width: "100%",
                                  backgroundColor: COLORS.lightGray,
                                  borderRadius: "999px",
                                  overflow: "hidden",
                                }}
                              >
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{
                                    width: `${(count / metrics.total) * 100}%`,
                                  }}
                                  style={{
                                    height: "100%",
                                    backgroundColor: COLORS.primary,
                                    borderRadius: "999px",
                                  }}
                                />
                              </div>
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {results.length > 0 && (
            <motion.section
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              style={{ display: "flex", flexDirection: "column", gap: "24px" }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "12px",
                }}
              >
                <h2
                  style={{
                    fontSize: "28px",
                    fontWeight: 800,
                    color: COLORS.mediumGray,
                    margin: 0,
                  }}
                >
                  Validation Results
                </h2>

                <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                  <button
                    onClick={reset}
                    style={{
                      padding: "10px 16px",
                      borderRadius: "14px",
                      border: `1px solid ${COLORS.secondLightGray}`,
                      color: COLORS.mediumGray,
                      fontSize: "14px",
                      fontWeight: 600,
                      backgroundColor: COLORS.white,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <RefreshCw style={{ width: "16px", height: "16px" }} />
                    Reset
                  </button>

                  <button
                    onClick={downloadExcel}
                    style={{
                      padding: "10px 16px",
                      borderRadius: "14px",
                      backgroundColor: COLORS.primary,
                      color: COLORS.mediumGray,
                      fontSize: "14px",
                      fontWeight: 800,
                      border: "none",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      boxShadow: "0 12px 24px rgba(246,230,0,0.24)",
                    }}
                  >
                    <Download style={{ width: "16px", height: "16px" }} />
                    Download Excel
                  </button>
                </div>
              </div>

              <div
                style={{
                  overflowX: "auto",
                  borderRadius: "20px",
                  border: `1px solid ${COLORS.secondLightGray}`,
                  backgroundColor: COLORS.white,
                  boxShadow: "0 8px 24px rgba(58,58,69,0.06)",
                }}
              >
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    textAlign: "left",
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        backgroundColor: COLORS.softYellow,
                        borderBottom: `1px solid ${COLORS.secondLightGray}`,
                      }}
                    >
                      <th
                        style={{
                          padding: "16px",
                          fontSize: "12px",
                          fontWeight: 800,
                          color: COLORS.faintReadableGray,
                          textTransform: "uppercase",
                        }}
                      >
                        ID
                      </th>
                      <th
                        style={{
                          padding: "16px",
                          fontSize: "12px",
                          fontWeight: 800,
                          color: COLORS.faintReadableGray,
                          textTransform: "uppercase",
                        }}
                      >
                        Actual Result
                      </th>
                      <th
                        style={{
                          padding: "16px",
                          fontSize: "12px",
                          fontWeight: 800,
                          color: COLORS.faintReadableGray,
                          textTransform: "uppercase",
                        }}
                      >
                        Status
                      </th>
                      <th
                        style={{
                          padding: "16px",
                          fontSize: "12px",
                          fontWeight: 800,
                          color: COLORS.faintReadableGray,
                          textTransform: "uppercase",
                        }}
                      >
                        Severity
                      </th>
                      <th
                        style={{
                          padding: "16px",
                          fontSize: "12px",
                          fontWeight: 800,
                          color: COLORS.faintReadableGray,
                          textTransform: "uppercase",
                        }}
                      >
                        Type
                      </th>
                      <th
                        style={{
                          padding: "16px",
                          fontSize: "12px",
                          fontWeight: 800,
                          color: COLORS.faintReadableGray,
                          textTransform: "uppercase",
                        }}
                      >
                        Remarks
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {results.map((res, idx) => (
                      <motion.tr
                        key={idx}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: idx * 0.05 }}
                        style={{
                          borderBottom: `1px solid ${COLORS.lightGray}`,
                        }}
                      >
                        <td
                          style={{
                            padding: "16px",
                            fontSize: "14px",
                            color: COLORS.faintReadableGray,
                            fontFamily: "monospace",
                          }}
                        >
                          #{idx + 1}
                        </td>
                        <td
                          style={{
                            padding: "16px",
                            fontSize: "14px",
                            color: COLORS.mediumGray,
                            maxWidth: "260px",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                          title={res.actualResult}
                        >
                          {res.actualResult}
                        </td>
                        <td style={{ padding: "16px" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                              padding: "6px 10px",
                              borderRadius: "999px",
                              fontSize: "12px",
                              fontWeight: 800,
                              backgroundColor:
                                res.status === "Pass"
                                  ? COLORS.greenSoft
                                  : COLORS.redBg,
                              color:
                                res.status === "Pass"
                                  ? COLORS.greenText
                                  : COLORS.redText,
                            }}
                          >
                            {res.status === "Pass" ? (
                              <CheckCircle2
                                style={{ width: "12px", height: "12px" }}
                              />
                            ) : (
                              <XCircle
                                style={{ width: "12px", height: "12px" }}
                              />
                            )}
                            {res.status}
                          </span>
                        </td>
                        <td style={{ padding: "16px" }}>
                          <span
                            style={{
                              fontSize: "12px",
                              fontWeight: 600,
                              padding: "4px 8px",
                              borderRadius: "8px",
                              border: `1px solid ${COLORS.secondLightGray}`,
                              backgroundColor: COLORS.softYellow,
                              color: COLORS.mediumGray,
                            }}
                          >
                            {res.severity}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: "16px",
                            fontSize: "14px",
                            color: COLORS.faintReadableGray,
                          }}
                        >
                          {res.defectType}
                        </td>
                        <td
                          style={{
                            padding: "16px",
                            fontSize: "14px",
                            color: COLORS.faintReadableGray,
                            fontStyle: "italic",
                            maxWidth: "220px",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                          title={res.remarks}
                        >
                          {res.remarks}
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        <footer
          style={{
            marginTop: "96px",
            paddingBottom: "48px",
            textAlign: "center",
            color: COLORS.faintReadableGray,
            fontSize: "14px",
          }}
        />
      </div>
    </div>
  );
}

//CHAGES DONE CSS2
