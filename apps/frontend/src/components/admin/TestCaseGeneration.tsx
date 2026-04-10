import React, { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

/* ─────────────────────────────────────────────────────────────────────────────
   TYPES
───────────────────────────────────────────────────────────────────────────── */
type ResultData = {
  count: number;
  message: string;
  txtDownload: string;
  excelDownload: string;
  testCases?: TestCase[];
  preview?: string;
  isPartial?: boolean;
};

type TestCase = {
  "Test case No.": string;
  "Function List/Test case description": string;
  "Condition/Feature to be tested": string;
  steps: string;
  "data set / values": string;
  expected_result: string;
};

type AppStatus = "idle" | "processing" | "done" | "error";

const PY_API_BASE = (process.env.NEXT_PUBLIC_PY_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

function withPyApiBase(urlOrPath: string): string {
  if (!urlOrPath) {
    return "";
  }
  if (/^https?:\/\//i.test(urlOrPath)) {
    return urlOrPath;
  }
  return `${PY_API_BASE}${urlOrPath.startsWith("/") ? "" : "/"}${urlOrPath}`;
}

/* ─────────────────────────────────────────────────────────────────────────────
   STYLES (injected once via a <style> tag)
───────────────────────────────────────────────────────────────────────────── */
const GLOBAL_CSS = `

`;

/* ─────────────────────────────────────────────────────────────────────────────
   CONSTANTS
───────────────────────────────────────────────────────────────────────────── */
const STAGES = [
  "SRS file received. Preparing upload payload.",
  "Extracting text from the uploaded document.",
  "Business Analyst and QA Engineer are generating scenarios.",
  "QA Reviewer and Finalizer are shaping the final output.",
];

const PIPELINE_STEPS = [
  "Uploading SRS",
  "Extracting Requirements",
  "Generating Test Cases",
  "Reviewing",
  "Finalizing Output",
];

const AGENTS = [
  { label: "Business Analyst", role: "Requirements Extraction", icon: "BA", startStep: 1, doneStep: 2 },
  { label: "QA Engineer", role: "Test Case Generation", icon: "QA", startStep: 2, doneStep: 3 },
  { label: "QA Reviewer", role: "Coverage & Gap Analysis", icon: "QR", startStep: 3, doneStep: 4 },
  { label: "Finalizer", role: "Output Structuring", icon: "FN", startStep: 3, doneStep: 4 },
] as const;

const COLS: { key: keyof TestCase; label: string; width: string }[] = [
  { key: "Test case No.", label: "#", width: "60px" },
  { key: "Function List/Test case description", label: "Description", width: "200px" },
  { key: "Condition/Feature to be tested", label: "Condition", width: "200px" },
  { key: "steps", label: "Steps", width: "180px" },
  { key: "data set / values", label: "Data", width: "140px" },
  { key: "expected_result", label: "Expected", width: "180px" },
];

const PAGE_SIZE = 8;

/* ─────────────────────────────────────────────────────────────────────────────
   COMPONENT: StyleInjector
───────────────────────────────────────────────────────────────────────────── */
function StyleInjector() {
  useEffect(() => {
    const id = "srs-generator-styles";
    if (document.getElementById(id)) return;

    const style = document.createElement("style");
    style.id = id;
    document.head.appendChild(style);

    return () => {
      document.getElementById(id)?.remove();
    };
  }, []);

  return null;
}

/* ─────────────────────────────────────────────────────────────────────────────
   COMPONENT: FileUpload
───────────────────────────────────────────────────────────────────────────── */
function FileUpload({
  onUpload,
  isProcessing,
}: {
  onUpload: (file: File) => void;
  isProcessing: boolean;
}) {
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (isProcessing) return;
    const file = e.dataTransfer.files[0];
    if (file) onUpload(file);
  };

  const handleClick = () => {
    if (!isProcessing) {
      document.getElementById("file-input")?.click();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleClick();
    }
  };

  return (
    <div
      className={`zone${isProcessing ? " zoneBusy" : ""}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Upload SRS document"
    >
      <input
        id="file-input"
        type="file"
        accept=".pdf,.txt"
        hidden
        disabled={isProcessing}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUpload(file);
          e.currentTarget.value = "";
        }}
      />
      <div className="zoneIconWrap">
        {isProcessing ? (
          <span className="spinner" />
        ) : (
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M16 12l-4-4m0 0l-4 4m4-4v9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
      <h2 className="zoneHeading">
        {isProcessing ? "Processing your document..." : "Upload SRS Document"}
      </h2>
      <p className="zoneHint">
        {isProcessing
          ? "Agents are working. This may take a minute."
          : "Drag & drop a PDF or TXT, or click to browse"}
      </p>
      {!isProcessing && <span className="zoneBadge">PDF / TXT</span>}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   COMPONENT: Pipeline
───────────────────────────────────────────────────────────────────────────── */
function Pipeline({
  activeStep,
  status,
}: {
  activeStep: number;
  status: AppStatus;
}) {
  return (
    <div className="card pipelineCard">
      <h3 className="cardHeading">
        <span className="dot" /> Processing Pipeline
      </h3>
      <div className="pipelineList">
        {PIPELINE_STEPS.map((label, index) => {
          const hasStarted = status !== "idle";
          const live =
            hasStarted &&
            status === "processing" &&
            label === "Generating Test Cases" &&
            activeStep >= 2;
          const done = hasStarted && index < activeStep && !live;
          const active = hasStarted && index === activeStep && !live;

          return (
            <div
              key={label}
              className={`step${done ? " stepDone" : ""}${active || live ? " stepActive" : ""}${live ? " stepLive" : ""}`}
            >
              <span
                className={`stepIcon${done ? " stepIconDone" : ""}${active || live ? " stepIconActive" : ""}${live ? " stepIconLive" : ""}`}
              >
                {done ? "OK" : active ? ">" : String(index + 1).padStart(2, "0")}
              </span>
              <span className={`stepLabel${active || done || live ? " stepLabelActive" : ""}`}>{label}</span>
              {(active || live) && <span className="activePill">{live ? "Live" : "Running"}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   COMPONENT: AgentStatus
───────────────────────────────────────────────────────────────────────────── */
function getAgentState(
  agent: (typeof AGENTS)[number],
  step: number,
  appStatus: AppStatus
): "pending" | "running" | "done" {
  if (agent.label === "QA Engineer" && appStatus === "processing" && step >= agent.startStep) {
    return "running";
  }

  if (appStatus === "done" && step >= agent.doneStep) return "done";

  if (appStatus === "processing" && step >= agent.startStep) {
    return step >= agent.doneStep ? "done" : "running";
  }

  if (appStatus === "error" && step >= agent.startStep) {
    return step >= agent.doneStep ? "done" : "running";
  }

  return "pending";
}

function AgentStatus({
  activeStep,
  status,
}: {
  activeStep: number;
  status: AppStatus;
}) {
  return (
    <div className="card agentCard">
      <h3 className="cardHeading">
        <span className="dot" /> Agent Status
      </h3>
      <div className="agentList">
        {AGENTS.map((agent) => {
          const state = getAgentState(agent, activeStep, status);
          const isActive = state === "running" || state === "done";
          const isLiveFocus = agent.label === "QA Engineer" && state === "running";

          return (
            <div
              key={agent.label}
              className={`agent${state === "running" ? " agentRunning" : ""}${state === "done" ? " agentDone" : ""}${isLiveFocus ? " agentLiveFocus" : ""}`}
            >
              <div className={`agentIconWrap${state === "running" ? " agentIconWrapRunning" : ""}${state === "done" ? " agentIconWrapDone" : ""}`}>
                <span className={`agentIcon${isActive ? " agentIconActive" : ""}`}>{agent.icon}</span>
                {state === "running" && <span className="ring" />}
              </div>
              <div className="agentInfo">
                <span className={`agentName${isActive ? " agentNameActive" : ""}`}>{agent.label}</span>
                <span className={`agentRole${state === "running" ? " agentRoleRunning" : ""}${state === "done" ? " agentRoleDone" : ""}`}>
                  {agent.role}
                </span>
              </div>
              <span className={`pill${state === "running" ? " pillRunning" : ""}${state === "done" ? " pillDone" : ""}`}>
                {state === "done" ? "Done" : state === "running" ? "Live" : "Wait"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   COMPONENT: ConsoleLog
───────────────────────────────────────────────────────────────────────────── */
function ConsoleLog({ logs }: { logs: string[] }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.scrollTop = ref.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="consoleCard" ref={ref}>
      <h3 className="consoleHeading">
        <span className="consoleDot" /> Processing Log
      </h3>
      {logs.length === 0 ? (
        <div className="consoleEmpty" aria-hidden="true" />
      ) : (
        logs.map((log, i) => (
          <div key={`${log}-${i}`} className="consoleLine">
            <span className="consolePrompt">{">"}</span>
            <span>{log}</span>
          </div>
        ))
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   COMPONENT: TestCaseTable
───────────────────────────────────────────────────────────────────────────── */
function TestCaseTable({ cases }: { cases: TestCase[] }) {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");

  const filtered = cases.filter((tc) =>
    Object.values(tc).some((v) => String(v).toLowerCase().includes(search.toLowerCase()))
  );

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const slice = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(0);
  };

  return (
    <div className="tcWrap">
      <div className="tcToolbar">
        <div className="tcMeta">
          <span className="tcCount">{filtered.length}</span>
          <span className="tcCountLabel">test cases</span>
          {search && <span className="tcFiltered">(filtered)</span>}
        </div>

        <div className="tcSearchWrap">
          <svg
            className="tcSearchIcon"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            className="tcSearch"
            placeholder="Filter test cases..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="tcTableWrap">
        <table className="tcTable">
          <thead>
            <tr>
              {COLS.map((col) => (
                <th key={col.key} style={{ minWidth: col.width }}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.length === 0 ? (
              <tr>
                <td colSpan={COLS.length} className="tcEmpty">
                  No matching test cases.
                </td>
              </tr>
            ) : (
              slice.map((tc, i) => (
                <tr key={`${tc["Test case No."]}-${i}`}>
                  {COLS.map((col) => (
                    <td key={col.key}>{tc[col.key] || "-"}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="tcPagination">
          <button className="pgBtn" onClick={() => setPage(0)} disabled={page === 0}>
            {"<<"}
          </button>
          <button className="pgBtn" onClick={() => setPage((p) => p - 1)} disabled={page === 0}>
            {"<"}
          </button>
          <span className="pgInfo">
            Page <strong>{page + 1}</strong> of <strong>{totalPages}</strong>
          </span>
          <button
            className="pgBtn"
            onClick={() => setPage((p) => p + 1)}
            disabled={page >= totalPages - 1}
          >
            {">"}
          </button>
          <button
            className="pgBtn"
            onClick={() => setPage(totalPages - 1)}
            disabled={page >= totalPages - 1}
          >
            {">>"}
          </button>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   COMPONENT: ResultCard
───────────────────────────────────────────────────────────────────────────── */
function ResultCard({ result }: { result: ResultData }) {
  const [showTable, setShowTable] = useState(false);
  const hasPreviewTable = !!result.testCases && result.testCases.length > 0;
  const hasRawPreview = !!result.preview;

  return (
    <div className="resultCard">
      <div className="resultHeader">
        <div className={result.isPartial ? "warningBadge" : "successBadge"}>
          {result.isPartial ? "Partial Output Only" : "Processing Complete"}
        </div>
        <p className="resultMeta">{result.message}</p>
        <p className="resultCount">
          <span className="resultCountNum">{result.count}</span> test cases generated
        </p>
      </div>

      <div className="resultActions">
        {result.txtDownload && (
          <a className="btn btnSecondary" href={result.txtDownload} target="_blank" rel="noreferrer">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path
                d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Download TXT
          </a>
        )}

        {result.excelDownload && (
          <a className="btn btnPrimary" href={result.excelDownload} target="_blank" rel="noreferrer">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path
                d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Download Excel
          </a>
        )}

        {hasPreviewTable && (
          <button className="btn btnGhost" onClick={() => setShowTable((v) => !v)}>
            {showTable ? "Hide Preview" : "Preview Table"}
          </button>
        )}
      </div>

      {showTable && hasPreviewTable && (
        <div className="tableSection">
          <TestCaseTable cases={result.testCases ?? []} />
        </div>
      )}

      {!hasPreviewTable && hasRawPreview && (
        <div className="previewBlock">
          <div className="previewTitle">Raw Agent Output Preview</div>
          <pre className="previewText">{result.preview}</pre>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   ROOT COMPONENT
───────────────────────────────────────────────────────────────────────────── */
export default  function TestCaseGenerator() {
  const [logs, setLogs] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState<AppStatus>("idle");
  const [error, setError] = useState("");
  const [result, setResult] = useState<ResultData | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
    };
  }, []);

  const stopTimeline = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startTimeline = (fileName: string) => {
    stopTimeline();

    setLogs([`Selected file: ${fileName}`]);
    setStep(0);
    setStatus("processing");
    setError("");
    setResult(null);

    let index = 0;

    timerRef.current = window.setInterval(() => {
      if (index >= STAGES.length) {
        stopTimeline();
        return;
      }

      setStep(index);
      setLogs((cur) => [...cur, STAGES[index]]);
      index++;
    }, 1800);
  };

  const uploadFile = async (file: File) => {
    startTimeline(file.name);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(`${PY_API_BASE}/generate-testcases/`, {
        method: "POST",
        body: formData,
      });

      const raw = await response.text();

      let data: Record<string, unknown> | null = null;
      try {
        data = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
      } catch {
        data = null;
      }

      if (!response.ok) {
        const detail =
          typeof data?.detail === "string"
            ? data.detail
            : typeof data?.message === "string"
            ? data.message
            : raw || "Request failed.";
        throw new Error(detail);
      }

      if (!data) {
        throw new Error("Server returned an invalid response.");
      }

      const message = typeof data.message === "string" ? data.message : "Success";
      const txtDownloadRaw = typeof data.txt_download === "string" ? data.txt_download : "";
      const excelDownloadRaw = typeof data.excel_download === "string" ? data.excel_download : "";
      const txtDownload = withPyApiBase(txtDownloadRaw);
      const excelDownload = withPyApiBase(excelDownloadRaw);
      const testCases = Array.isArray(data.test_cases) ? (data.test_cases as TestCase[]) : [];
      const preview = typeof data.preview === "string" ? data.preview : "";
      const count = typeof data.count === "number" ? data.count : testCases.length;
      const isPartial = !excelDownload || testCases.length === 0;

      stopTimeline();

      setResult({
        count,
        message,
        txtDownload,
        excelDownload,
        testCases,
        preview,
        isPartial,
      });

      if (isPartial) {
        setStatus("error");
        setStep(4);
        setError(
          "Agent pipeline did not finish structured output. TXT output is available, but preview table or Excel generation failed."
        );
        setLogs((cur) => [
          ...cur,
          "Generation completed with errors. Structured output is incomplete.",
        ]);
        return;
      }

      setStep(4);
      setStatus("done");
      setLogs((cur) => [...cur, "Processing complete. Output files are ready to download."]);
    } catch (err: unknown) {
      stopTimeline();
      setStatus("error");
      const msg =
        err instanceof TypeError && err.message === "Failed to fetch"
          ? `Failed to fetch. Check that Python API is running at ${PY_API_BASE} and CORS allows your frontend origin.`
          : err instanceof Error
          ? err.message
          : "Something went wrong.";
      setError(msg);
      setLogs((cur) => [...cur, `Generation failed: ${msg}`]);
    }
  };

  return (
    <>
      <StyleInjector />
      <section className="tcgPage">
      <main className="shell">
        <div className="hero">
          <span className="eyebrow">AI QA Automation</span>
          <h1 className="title">
             <span className="arrow"></span>Generate Test Cases / Scenarios
          </h1>
          <p className="subcopy">
            Upload an SRS document, watch the multi-agent pipeline process it in real
            time, then preview and download your structured test cases as TXT or Excel.
          </p>
        </div>

        <FileUpload onUpload={uploadFile} isProcessing={status === "processing"} />

        <div className="grid">
          <Pipeline activeStep={step} status={status} />
          <AgentStatus activeStep={step} status={status} />
          <ConsoleLog logs={logs} />
        </div>

        {error && (
          <div className="errorCard">
            <span className="errorIcon">!</span>
            <span>{error}</span>
          </div>
        )}

        {result && <ResultCard result={result} />}
      </main>
      </section>
    </>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   APP MOUNT
───────────────────────────────────────────────────────────────────────────── */
const container = document.getElementById("root");

if (container) {
  createRoot(container).render(
    <StrictMode>
      <TestCaseGenerator />
    </StrictMode>
  );
}

