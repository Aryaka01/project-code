'use client';

import React, { useState, useRef } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import * as XLSX from 'xlsx';
import { motion, AnimatePresence } from 'framer-motion';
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
  FileUp
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Initialize Gemini
const genAI = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY || '' });

interface TestCase {
  [key: string]: any;
  expectedStatus?: 'Pass' | 'Fail';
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
  status: 'Pass' | 'Fail';
  testingTime: string;
  defectId: string;
  severity: string;
  defectType: string;
  remarks: string;
}

export default function SRSJsonTestValidator() {
  const [srsText, setSrsText] = useState('');
  const [srsFileName, setSrsFileName] = useState('');
  const [jsonText, setJsonText] = useState('');
  const [jsonFileName, setJsonFileName] = useState('');
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [results, setResults] = useState<ValidationResult[]>([]);
  const [metrics, setMetrics] = useState<ValidationMetrics | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showMetrics, setShowMetrics] = useState(false);

  const excelInputRef = useRef<HTMLInputElement>(null);
  const srsPdfInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const handleSrsPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      setError('Please upload a valid PDF file for the SRS.');
      return;
    }

    setSrsFileName(file.name);
    setIsProcessing(true);
    setError(null);

    try {
      const pdfjsModule = await import('pdfjs-dist');
      const pdfjsLib = (pdfjsModule as any).default || pdfjsModule;

      if (!pdfjsLib || typeof pdfjsLib.getDocument !== 'function') {
        throw new Error('PDF library failed to load correctly. Please try again.');
      }

      const version = pdfjsLib.version || '5.5.207';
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
        throw new Error('Failed to load PDF document.');
      }

      let fullText = '';

      for (let i = 1; i <= pdf.numPages; i++) {
        try {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();

          if (textContent && Array.isArray(textContent.items)) {
            const pageText = textContent.items
              .map((item: any) => {
                if (item && typeof item.str === 'string') return item.str;
                return '';
              })
              .join(' ');
            fullText += pageText + '\n';
          }
        } catch (pageErr) {
          console.warn(`Failed to extract text from page ${i}`, pageErr);
        }
      }

      const trimmedText = fullText.trim();
      if (!trimmedText) {
        throw new Error('The PDF appears to be empty or contains only images/scanned text.');
      }

      setSrsText(trimmedText);
      setError(null);
    } catch (err: any) {
      console.error('PDF Processing Error:', err);
      setError('PDF Error: ' + (err.message || 'An unexpected error occurred while reading the PDF.'));
    } finally {
      setIsProcessing(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleJsonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isJsonFile =
      file.type === 'application/json' || file.name.toLowerCase().endsWith('.json');

    if (!isJsonFile) {
      setError('Please upload a valid JSON file.');
      return;
    }

    setJsonFileName(file.name);
    setIsProcessing(true);
    setError(null);

    try {
      const rawText = await file.text();

      if (!rawText.trim()) {
        throw new Error('The JSON file is empty.');
      }

      const parsedJson = JSON.parse(rawText);
      const formattedJson = JSON.stringify(parsedJson, null, 2);

      setJsonText(formattedJson);
      setError(null);
    } catch (err: any) {
      console.error('JSON Processing Error:', err);
      setError('JSON Error: ' + (err.message || 'An unexpected error occurred while reading the JSON file.'));
    } finally {
      setIsProcessing(false);
      if (e.target) e.target.value = '';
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
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws) as any[];

        const processedData = data.map((row) => {
          const expectedKey = Object.keys(row).find(
            (key) =>
              /expected|target|status|result/i.test(key) &&
              /pass|fail/i.test(String(row[key]))
          );

          if (expectedKey) {
            const val = String(row[expectedKey]).toLowerCase();
            row.expectedStatus = val.includes('pass') ? 'Pass' : 'Fail';
          }

          return row;
        });

        setTestCases(processedData as TestCase[]);
        setError(null);
      } catch (err) {
        setError('Failed to parse Excel file. Please ensure it is a valid .xlsx or .xls file.');
      }
    };

    reader.readAsBinaryString(file);
  };

  const validateTestCases = async () => {
    if (!srsText || !jsonText || testCases.length === 0) {
      setError('Please upload SRS PDF, JSON file, and Excel test cases before validation.');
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
          startIndex: i
        });
      }

      let completedCount = 0;

      for (let i = 0; i < batches.length; i += CONCURRENT_BATCHES) {
        const currentBatches = batches.slice(i, i + CONCURRENT_BATCHES);

        await Promise.all(
          currentBatches.map(async (batchInfo) => {
            const batchIndices = Array.from(
              { length: batchInfo.data.length },
              (_, k) => batchInfo.startIndex + k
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
                        "remarks"
                      ]
                    }
                  }
                }
              });

              const resultText = response.text || '[]';
              const batchResults = JSON.parse(resultText) as ValidationResult[];

              batchResults.forEach((res, idx) => {
                if (batchIndices[idx] !== undefined) {
                  newResults[batchIndices[idx]] = res;
                }
              });

              batchIndices.forEach((originalIdx) => {
                if (!newResults[originalIdx]) {
                  newResults[originalIdx] = {
                    actualResult: 'Error: No result returned',
                    status: 'Fail',
                    testingTime: '0',
                    defectId: 'ERR',
                    severity: 'N/A',
                    defectType: 'N/A',
                    remarks: 'AI skipped this item.'
                  };
                }
              });
            } catch (innerErr: any) {
              console.error(`Error validating batch starting at ${batchInfo.startIndex}:`, innerErr);
              batchIndices.forEach((idx) => {
                newResults[idx] = {
                  actualResult: 'Error during batch validation',
                  status: 'Fail',
                  testingTime: '0',
                  defectId: 'ERR',
                  severity: 'N/A',
                  defectType: 'N/A',
                  remarks: innerErr.message || 'Unknown error'
                };
              });
            }

            completedCount += batchInfo.data.length;
            setProgress(Math.min(100, Math.round((completedCount / testCases.length) * 100)));
          })
        );
      }

      const finalResults = newResults.filter(Boolean);
      setResults(finalResults);
      calculateMetrics(finalResults);
    } catch (err: any) {
      console.error(err);
      setError('An error occurred during validation: ' + (err.message || 'Unknown error'));
    } finally {
      setIsProcessing(false);
    }
  };

  const calculateMetrics = (validationResults: ValidationResult[]) => {
    const total = validationResults.length;
    const passed = validationResults.filter((r) => r.status === 'Pass').length;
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
      let tp = 0, tn = 0, fp = 0, fn = 0;

      testCases.forEach((tc, i) => {
        const actual = validationResults[i]?.status;
        const expected = tc.expectedStatus;
        if (!actual || !expected) return;

        if (expected === 'Pass' && actual === 'Pass') tp++;
        if (expected === 'Fail' && actual === 'Fail') tn++;
        if (expected === 'Fail' && actual === 'Pass') fp++;
        if (expected === 'Pass' && actual === 'Fail') fn++;
      });

      cm = { tp, tn, fp, fn };
      precision = tp + fp > 0 ? tp / (tp + fp) : 0;
      recall = tp + fn > 0 ? tp / (tp + fn) : 0;
      f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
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
      typeBreakdown
    });

    setShowMetrics(true);
  };

  const downloadExcel = () => {
    if (results.length === 0 || results.length !== testCases.length) {
      setError('Results are not ready or mismatch with test cases.');
      return;
    }

    const combinedData = testCases.map((tc, index) => {
      const res = results[index];
      if (!res) return tc;

      return {
        ...tc,
        'Actual Result': res.actualResult || '',
        'Pass/Failed': res.status || '',
        'Testing Time (Days)': res.testingTime || '',
        'Man Days/Defect ID': res.defectId || '',
        'Defect Severity': res.severity || '',
        'Defect Type': res.defectType || '',
        'Remarks': res.remarks || '',
      };
    });

    const ws = XLSX.utils.json_to_sheet(combinedData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Validation Results");
    XLSX.writeFile(wb, `Validated_${fileName || 'TestCases'}.xlsx`);
  };

  const reset = () => {
    setSrsText('');
    setSrsFileName('');
    setJsonText('');
    setJsonFileName('');
    setTestCases([]);
    setResults([]);
    setMetrics(null);
    setShowMetrics(false);
    setFileName('');
    setError(null);
    setProgress(0);

    if (excelInputRef.current) excelInputRef.current.value = '';
    if (srsPdfInputRef.current) srsPdfInputRef.current.value = '';
    if (jsonInputRef.current) jsonInputRef.current.value = '';
  };

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-7xl mx-auto">
      <header className="mb-12 text-center">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-100 text-zinc-600 text-xs font-medium mb-4"
        >
          <CheckCircle2 className="w-3 h-3 text-emerald-500" />
          AI-Powered QA Automation
        </motion.div>

        <h1 className="text-4xl md:text-5xl font-display font-bold tracking-tight text-zinc-900 mb-4">
          SRS + JSON Test Validator
        </h1>

        <p className="text-zinc-500 max-w-3xl mx-auto">
          Upload SRS PDF, JSON data, and Test Case Excel to validate test cases using both requirement logic and actual data/configuration.
        </p>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 mb-12">
        {/* Step 1: SRS */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex flex-col gap-4"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-zinc-900 text-white flex items-center justify-center font-bold text-sm">
                1
              </div>
              <h2 className="text-xl font-display font-semibold">SRS PDF</h2>
            </div>

            <button
              onClick={() => srsPdfInputRef.current?.click()}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-zinc-200 text-zinc-600 text-xs font-bold hover:bg-zinc-50 transition-colors"
            >
              <FileUp className="w-3.5 h-3.5" />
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
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-100 border border-zinc-200 text-zinc-600 text-xs font-medium">
              <FileText className="w-3.5 h-3.5 text-zinc-400" />
              Loaded from: <span className="font-bold text-zinc-900">{srsFileName}</span>
              <button
                onClick={() => {
                  setSrsFileName('');
                  setSrsText('');
                }}
                className="ml-auto text-zinc-400 hover:text-red-500"
              >
                <XCircle className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="relative group">
            <textarea
              value={srsText}
              onChange={(e) => setSrsText(e.target.value)}
              placeholder="Paste your SRS content here or upload a PDF..."
              className="w-full h-[280px] p-4 rounded-2xl border border-zinc-200 bg-white focus:ring-2 focus:ring-zinc-900 focus:border-transparent transition-all outline-none resize-none font-sans text-sm leading-relaxed"
            />
            <div className="absolute bottom-4 right-4 text-zinc-400 text-xs pointer-events-none">
              {srsText.length} characters
            </div>
          </div>
        </motion.div>

        {/* Step 2: JSON */}
        <motion.div
          initial={{ opacity: 0, x: 0 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex flex-col gap-4"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-zinc-900 text-white flex items-center justify-center font-bold text-sm">
                2
              </div>
              <h2 className="text-xl font-display font-semibold">JSON Data</h2>
            </div>

            <button
              onClick={() => jsonInputRef.current?.click()}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-zinc-200 text-zinc-600 text-xs font-bold hover:bg-zinc-50 transition-colors"
            >
              <FileUp className="w-3.5 h-3.5" />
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
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-100 border border-zinc-200 text-zinc-600 text-xs font-medium">
              <FileText className="w-3.5 h-3.5 text-zinc-400" />
              Loaded from: <span className="font-bold text-zinc-900">{jsonFileName}</span>
              <button
                onClick={() => {
                  setJsonFileName('');
                  setJsonText('');
                }}
                className="ml-auto text-zinc-400 hover:text-red-500"
              >
                <XCircle className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="relative group">
            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              placeholder="Paste your JSON content here or upload a JSON file..."
              className="w-full h-[280px] p-4 rounded-2xl border border-zinc-200 bg-white focus:ring-2 focus:ring-zinc-900 focus:border-transparent transition-all outline-none resize-none font-sans text-sm leading-relaxed"
            />
            <div className="absolute bottom-4 right-4 text-zinc-400 text-xs pointer-events-none">
              {jsonText.length} characters
            </div>
          </div>
        </motion.div>

        {/* Step 3: Excel */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex flex-col gap-4"
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-full bg-zinc-900 text-white flex items-center justify-center font-bold text-sm">
              3
            </div>
            <h2 className="text-xl font-display font-semibold">Test Case Excel</h2>
          </div>

          <div
            onClick={() => excelInputRef.current?.click()}
            className={cn(
              "flex-1 min-h-[280px] border-2 border-dashed rounded-2xl flex flex-col items-center justify-center p-8 cursor-pointer transition-all",
              testCases.length > 0
                ? "border-emerald-200 bg-emerald-50/30"
                : "border-zinc-200 hover:border-zinc-400 bg-white"
            )}
          >
            <input
              type="file"
              ref={excelInputRef}
              onChange={handleExcelUpload}
              accept=".xlsx, .xls"
              className="hidden"
            />

            {testCases.length > 0 ? (
              <div className="text-center">
                <div className="w-16 h-16 rounded-2xl bg-emerald-100 flex items-center justify-center mx-auto mb-4">
                  <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
                </div>
                <p className="font-medium text-zinc-900 mb-1">{fileName}</p>
                <p className="text-sm text-emerald-600 font-medium">{testCases.length} Test Cases Loaded</p>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setTestCases([]);
                    setFileName('');
                    if (excelInputRef.current) excelInputRef.current.value = '';
                  }}
                  className="mt-4 text-xs text-zinc-400 hover:text-zinc-600 underline"
                >
                  Change file
                </button>
              </div>
            ) : (
              <div className="text-center">
                <div className="w-16 h-16 rounded-2xl bg-zinc-100 flex items-center justify-center mx-auto mb-4 group-hover:bg-zinc-200 transition-colors">
                  <Upload className="w-8 h-8 text-zinc-400" />
                </div>
                <p className="font-medium text-zinc-900 mb-1">Upload Test Cases</p>
                <p className="text-sm text-zinc-400">Click or drag and drop .xlsx file</p>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      <div className="flex flex-col items-center gap-4 mb-12">
        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-50 text-red-600 text-sm border border-red-100"
            >
              <AlertCircle className="w-4 h-4" />
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        <button
          onClick={validateTestCases}
          disabled={isProcessing || !srsText || !jsonText || testCases.length === 0}
          className={cn(
            "group relative px-8 py-4 rounded-2xl font-display font-bold text-lg transition-all flex items-center gap-3 overflow-hidden",
            isProcessing || !srsText || !jsonText || testCases.length === 0
              ? "bg-zinc-100 text-zinc-400 cursor-not-allowed"
              : "bg-zinc-900 text-white hover:bg-zinc-800 shadow-xl shadow-zinc-200 active:scale-95"
          )}
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Processing {progress}%
            </>
          ) : (
            <>
              Start Validation
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </>
          )}

          {isProcessing && (
            <motion.div
              className="absolute bottom-0 left-0 h-1 bg-emerald-500"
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
            animate={{ opacity: 1, height: 'auto' }}
            className="mb-12 space-y-8"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[
                { label: 'Accuracy', value: `${metrics.accuracy.toFixed(1)}%`, color: 'text-emerald-600' },
                { label: 'Total Cases', value: metrics.total, color: 'text-zinc-900' },
                { label: 'Passed', value: metrics.passed, color: 'text-emerald-600' },
                { label: 'Failed', value: metrics.failed, color: 'text-red-600' },
              ].map((stat, i) => (
                <div key={i} className="p-6 rounded-2xl bg-white border border-zinc-200 shadow-sm">
                  <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">{stat.label}</p>
                  <p className={cn("text-3xl font-display font-bold", stat.color)}>{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="p-8 rounded-3xl bg-zinc-900 text-white overflow-hidden relative">
                <div className="relative z-10">
                  <h3 className="text-xl font-display font-bold mb-6 flex items-center gap-2">
                    Confusion Matrix
                    {!metrics.confusionMatrix && (
                      <span className="text-[10px] font-normal bg-zinc-800 px-2 py-0.5 rounded text-zinc-400">
                        Requires &apos;Expected Status&apos; column
                      </span>
                    )}
                  </h3>

                  {metrics.confusionMatrix ? (
                    <div className="grid grid-cols-2 gap-4 max-w-sm mx-auto">
                      <div className="aspect-square rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex flex-col items-center justify-center p-4">
                        <span className="text-2xl font-bold">{metrics.confusionMatrix.tp}</span>
                        <span className="text-[10px] uppercase tracking-widest opacity-60">True Positive</span>
                      </div>
                      <div className="aspect-square rounded-2xl bg-red-500/20 border border-red-500/30 flex flex-col items-center justify-center p-4">
                        <span className="text-2xl font-bold">{metrics.confusionMatrix.fn}</span>
                        <span className="text-[10px] uppercase tracking-widest opacity-60">False Negative</span>
                      </div>
                      <div className="aspect-square rounded-2xl bg-orange-500/20 border border-orange-500/30 flex flex-col items-center justify-center p-4">
                        <span className="text-2xl font-bold">{metrics.confusionMatrix.fp}</span>
                        <span className="text-[10px] uppercase tracking-widest opacity-60">False Positive</span>
                      </div>
                      <div className="aspect-square rounded-2xl bg-zinc-800 border border-zinc-700 flex flex-col items-center justify-center p-4">
                        <span className="text-2xl font-bold">{metrics.confusionMatrix.tn}</span>
                        <span className="text-[10px] uppercase tracking-widest opacity-60">True Negative</span>
                      </div>
                    </div>
                  ) : (
                    <div className="h-48 flex flex-col items-center justify-center text-center text-zinc-500 space-y-2">
                      <AlertCircle className="w-8 h-8 opacity-20" />
                      <p className="text-sm">
                        Upload an Excel with an &quot;Expected Status&quot; column to see detailed accuracy metrics.
                      </p>
                    </div>
                  )}

                  {metrics.confusionMatrix && (
                    <div className="mt-8 grid grid-cols-3 gap-4 text-center border-t border-zinc-800 pt-6">
                      <div>
                        <p className="text-xs text-zinc-500 mb-1">Precision</p>
                        <p className="font-mono font-bold text-emerald-400">{(metrics.precision * 100).toFixed(1)}%</p>
                      </div>
                      <div>
                        <p className="text-xs text-zinc-500 mb-1">Recall</p>
                        <p className="font-mono font-bold text-blue-400">{(metrics.recall * 100).toFixed(1)}%</p>
                      </div>
                      <div>
                        <p className="text-xs text-zinc-500 mb-1">F1 Score</p>
                        <p className="font-mono font-bold text-purple-400">{metrics.f1Score.toFixed(2)}</p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
              </div>

              <div className="p-8 rounded-3xl bg-white border border-zinc-200 shadow-sm">
                <h3 className="text-xl font-display font-bold text-zinc-900 mb-6">Defect Distribution</h3>

                <div className="space-y-6">
                  <div>
                    <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3">By Severity</p>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(metrics.severityBreakdown).map(([sev, count]) => (
                        <div
                          key={sev}
                          className="px-3 py-1.5 rounded-xl bg-zinc-50 border border-zinc-100 flex items-center gap-2"
                        >
                          <span
                            className={cn(
                              "w-2 h-2 rounded-full",
                              sev === 'Critical' ? "bg-red-500" :
                              sev === 'High' ? "bg-orange-500" :
                              sev === 'Medium' ? "bg-yellow-500" :
                              "bg-zinc-300"
                            )}
                          />
                          <span className="text-xs font-bold text-zinc-700">{sev}</span>
                          <span className="text-xs text-zinc-400">{count}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3">By Type</p>
                    <div className="space-y-2">
                      {Object.entries(metrics.typeBreakdown).map(([type, count]) => (
                        <div key={type} className="group">
                          <div className="flex justify-between text-xs mb-1">
                            <span className="font-medium text-zinc-600">{type}</span>
                            <span className="font-bold text-zinc-900">{count}</span>
                          </div>
                          <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${(count / metrics.total) * 100}%` }}
                              className="h-full bg-zinc-900 rounded-full"
                            />
                          </div>
                        </div>
                      ))}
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
            className="space-y-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-display font-bold text-zinc-900">Validation Results</h2>

              <div className="flex gap-3">
                <button
                  onClick={reset}
                  className="px-4 py-2 rounded-xl border border-zinc-200 text-zinc-600 text-sm font-medium hover:bg-zinc-50 transition-colors flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  Reset
                </button>

                <button
                  onClick={downloadExcel}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors flex items-center gap-2 shadow-lg shadow-emerald-100"
                >
                  <Download className="w-4 h-4" />
                  Download Excel
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50 border-bottom border-zinc-200">
                    <th className="p-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">ID</th>
                    <th className="p-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Actual Result</th>
                    <th className="p-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Status</th>
                    <th className="p-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Severity</th>
                    <th className="p-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Type</th>
                    <th className="p-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Remarks</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-zinc-100">
                  {results.map((res, idx) => (
                    <motion.tr
                      key={idx}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: idx * 0.05 }}
                      className="hover:bg-zinc-50/50 transition-colors"
                    >
                      <td className="p-4 text-sm font-mono text-zinc-400">#{idx + 1}</td>
                      <td className="p-4 text-sm text-zinc-600 max-w-xs truncate" title={res.actualResult}>
                        {res.actualResult}
                      </td>
                      <td className="p-4">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold",
                            res.status === 'Pass'
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          )}
                        >
                          {res.status === 'Pass'
                            ? <CheckCircle2 className="w-3 h-3" />
                            : <XCircle className="w-3 h-3" />
                          }
                          {res.status}
                        </span>
                      </td>
                      <td className="p-4">
                        <span
                          className={cn(
                            "text-xs font-medium px-2 py-0.5 rounded border",
                            res.severity === 'Critical' ? "border-red-200 bg-red-50 text-red-700" :
                            res.severity === 'High' ? "border-orange-200 bg-orange-50 text-orange-700" :
                            "border-zinc-200 bg-zinc-50 text-zinc-600"
                          )}
                        >
                          {res.severity}
                        </span>
                      </td>
                      <td className="p-4 text-sm text-zinc-500">{res.defectType}</td>
                      <td className="p-4 text-sm text-zinc-400 italic truncate max-w-[200px]" title={res.remarks}>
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

      <footer className="mt-24 pb-12 text-center text-zinc-400 text-sm"></footer>
    </div>
  );
}