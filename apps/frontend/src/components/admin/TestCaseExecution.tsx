/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { GoogleGenAI, Type } from "@google/genai";
import * as XLSX from "xlsx";
import { motion, AnimatePresence } from "framer-motion";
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
  BarChart3,
  LayoutDashboard,
  ClipboardList,
} from "lucide-react";


// Initialize Gemini
const genAI = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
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

type TabType = "validation" | "analysis" | "results";

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>("validation");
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

  const getStatValueClass = (label: string) => {
    switch (label) {
      case "Accuracy":
        return "test-case-stat-value primary";
      case "Passed":
        return "test-case-stat-value success";
      case "Failed":
        return "test-case-stat-value danger";
      default:
        return "test-case-stat-value default";
    }
  };

  const getProgressFillClass = (count: number) => {
    if (!metrics) return "test-case-progress-fill other width-0";
    const ratio = (count / metrics.total) * 100;
    const rounded = Math.min(100, Math.max(0, Math.round(ratio / 5) * 5));
    return `test-case-progress-fill ${rounded >= 100 ? "width-100" : `width-${rounded}`} ${count === 0 ? "other" : ""}`.trim();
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

      const version = pdfjsLib.version || "4.0.379";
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
      setActiveTab("results");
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
    setFileName("");
    setError(null);
    setProgress(0);
    setActiveTab("validation");

    if (excelInputRef.current) excelInputRef.current.value = "";
    if (srsPdfInputRef.current) srsPdfInputRef.current.value = "";
    if (jsonInputRef.current) jsonInputRef.current.value = "";
  };

  return (
    <div className="test-case-execution">
      {/* Navigation Bar */}
      <nav className="test-case-nav">
        <div className="test-case-logo">
          <div className="test-case-logo-icon">
            <CheckCircle2 />
          </div>
          <span className="test-case-logo-text">
            AI Validator
          </span>
        </div>

        <div className="test-case-tabs">
          {[
            { id: "validation", label: "Start Validation", icon: LayoutDashboard },
            { id: "analysis", label: "Analysis", icon: BarChart3 },
            { id: "results", label: "Test Cases Output", icon: ClipboardList },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={`test-case-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            >
              <tab.icon />
              {tab.label}
            </button>
          ))}
        </div>

        <div className="test-case-progress">
          {isProcessing && (
            <div className="test-case-progress-text">
              <Loader2 className="animate-spin" />
              {progress}%
            </div>
          )}
        </div>
      </nav>

      <main className="test-case-main">
        <AnimatePresence mode="wait">
          {activeTab === "validation" && (
            <motion.div
              key="validation"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <header className="test-case-header">
                <h1>Execute Test Cases</h1>
                <p>
                  Upload your project documents to begin the AI-powered validation process.
                </p>
              </header>

              <div className="test-case-grid">
                {/* SRS Upload */}
                <div className="test-case-card">
                  <div className="test-case-card-header">
                    <h3>1. SRS Document</h3>
                    <button
                      onClick={() => srsPdfInputRef.current?.click()}
                      className="test-case-upload-btn"
                    >
                      Upload PDF
                    </button>
                    <input type="file" ref={srsPdfInputRef} onChange={handleSrsPdfUpload} accept="application/pdf" className="hidden" />
                  </div>
                  <textarea
                    value={srsText}
                    onChange={(e) => setSrsText(e.target.value)}
                    placeholder="SRS content will appear here..."
                    className="test-case-textarea"
                  />
                  {srsFileName && <div className="test-case-file-name"><CheckCircle2 /> {srsFileName}</div>}
                </div>

                {/* JSON Upload */}
                <div className="test-case-card">
                  <div className="test-case-card-header">
                    <h3>2. JSON Data</h3>
                    <button
                      onClick={() => jsonInputRef.current?.click()}
                      className="test-case-upload-btn"
                    >
                      Upload JSON
                    </button>
                    <input type="file" ref={jsonInputRef} onChange={handleJsonUpload} accept=".json" className="hidden" />
                  </div>
                  <textarea
                    value={jsonText}
                    onChange={(e) => setJsonText(e.target.value)}
                    placeholder="JSON content will appear here..."
                    className="test-case-textarea json"
                  />
                  {jsonFileName && <div className="test-case-file-name"><CheckCircle2 /> {jsonFileName}</div>}
                </div>

                {/* Excel Upload */}
                <div className="test-case-card">
                  <div className="test-case-card-header">
                    <h3>3. Test Cases</h3>
                    <button
                      onClick={() => excelInputRef.current?.click()}
                      className="test-case-upload-btn"
                    >
                      Upload Excel
                    </button>
                    <input type="file" ref={excelInputRef} onChange={handleExcelUpload} accept=".xlsx,.xls" className="hidden" />
                  </div>
                  <div
                    onClick={() => excelInputRef.current?.click()}
                    className="test-case-drop-area"
                  >
                    {testCases.length > 0 ? (
                      <div className="test-case-loaded-file">
                        <FileSpreadsheet className="test-case-file-icon" />
                        <p>{fileName}</p>
                        <p>{testCases.length} cases loaded</p>
                      </div>
                    ) : (
                      <>
                        <Upload className="test-case-drop-icon" />
                        <p className="test-case-drop-text">Click to upload .xlsx</p>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="test-case-actions">
                {error && (
                  <div className="test-case-error">
                    <AlertCircle />
                    {error}
                  </div>
                )}
                <button
                  onClick={validateTestCases}
                  disabled={isProcessing || !srsText || !jsonText || testCases.length === 0}
                  className={`test-case-validate-btn ${isProcessing || !srsText || !jsonText || testCases.length === 0 ? 'disabled' : ''}`}
                >
                  {isProcessing ? <Loader2 className="animate-spin" /> : <ArrowRight />}
                  {isProcessing ? "Validating..." : "Test"}
                </button>
              </div>
            </motion.div>
          )}

          {activeTab === "analysis" && (
            <motion.div
              key="analysis"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              {!metrics ? (
                <div className="test-case-no-data">
                  <BarChart3 />
                  <h2>No Analysis Data</h2>
                  <p>Complete a validation to see metrics and analysis.</p>
                </div>
              ) : (
                <>
                  <header className="test-case-analysis-header">
                    <h1>Validation Analysis</h1>
                  </header>

                  <div className="test-case-stats-grid">
                    {[
                      { label: "Accuracy", value: `${metrics.accuracy.toFixed(1)}%`, color: COLORS.primary },
                      { label: "Passed", value: metrics.passed, color: COLORS.greenText },
                      { label: "Failed", value: metrics.failed, color: COLORS.redText },
                      { label: "Total Cases", value: metrics.total, color: COLORS.mediumGray },
                    ].map((stat, i) => (
                      <div key={i} className="test-case-stat-card">
                        <p className="test-case-stat-label">{stat.label}</p>
                        <p className={getStatValueClass(stat.label)}>{stat.value}</p>
                      </div>
                    ))}
                  </div>

                  <div className="test-case-charts-grid">
                    <div className="test-case-chart-card">
                      <h3>Defect Severity</h3>
                      <div className="test-case-severity-list">
                        {Object.entries(metrics.severityBreakdown).map(([sev, count]) => (
                          <div key={sev}>
                            <div className="test-case-severity-item">
                              <span className="test-case-severity-label">{sev}</span>
                              <span className="test-case-severity-count">{count}</span>
                            </div>
                            <div className="test-case-progress-bar">
                              <div className={getProgressFillClass(count as number)} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="test-case-chart-card">
                      <h3>Defect Types</h3>
                      <div className="test-case-types-list">
                        {Object.entries(metrics.typeBreakdown).map(([type, count]) => (
                          <div key={type} className="test-case-type-item">
                            <p className="test-case-type-count">{count}</p>
                            <p className="test-case-type-label">{type}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          )}

          {activeTab === "results" && (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <div className="test-case-results-header">
                <h1>Validation Results</h1>
                <div className="test-case-results-buttons">
                  <button
                    onClick={downloadExcel}
                    disabled={results.length === 0}
                    className="test-case-export-btn"
                  >
                    <Download /> Export Excel
                  </button>
                  <button
                    onClick={reset}
                    className="test-case-reset-btn"
                  >
                    <RefreshCw /> Reset
                  </button>
                </div>
              </div>

              {results.length === 0 ? (
                <div className="test-case-no-results">
                  <ClipboardList />
                  <h2>No Results Yet</h2>
                  <p>Run a validation to see detailed test case results.</p>
                </div>
              ) : (
                <div className="test-case-table-container">
                  <div className="test-case-table-wrapper">
                    <table className="test-case-table">
                      <thead className="test-case-thead">
                        <tr>
                          <th className="test-case-th">ID</th>
                          <th className="test-case-th">Status</th>
                          <th className="test-case-th">Severity</th>
                          <th className="test-case-th">Type</th>
                          <th className="test-case-th">Actual Result</th>
                        </tr>
                      </thead>
                      <tbody>
                        {results.map((res, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="test-case-td id">#{idx + 1}</td>
                            <td className="test-case-td">
                              <span className={`test-case-status-badge ${res.status === "Pass" ? "pass" : "fail"}`}>
                                {res.status === "Pass" ? <CheckCircle2 /> : <XCircle />}
                                {res.status}
                              </span>
                            </td>
                            <td className="test-case-td">
                              <span className="test-case-severity-text">{res.severity}</span>
                            </td>
                            <td className="test-case-td">
                              <span className="test-case-type-text">{res.defectType}</span>
                            </td>
                            <td className="test-case-td">
                              <p className="test-case-result-text">{res.actualResult}</p>
                              {res.remarks && <p className="test-case-result-note">Note: {res.remarks}</p>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}