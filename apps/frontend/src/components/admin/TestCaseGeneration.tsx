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

/* ─────────────────────────────────────────────────────────────────────────────
   STYLES (injected once via a <style> tag)
───────────────────────────────────────────────────────────────────────────── */
const GLOBAL_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=DM+Sans:wght@300;400;500;600;700&display=swap');

:root {
  --black:          #ffffff;
  --deep:           #0d1117;
  --dark-blue:      #0d1b2a;
  --dark-blue-mid:  #112236;
  --dark-blue-hi:   #1a3150;
  --border:         rgba(245,197,24,0.15);
  --border-hi:      rgba(245,197,24,0.45);
  --text:           #d4dbe6;
  --muted:          #6b7a90;
  --yellow:         #f5c518;
  --yellow-dim:     #c9991a;
  --yellow-glow:    rgba(245,197,24,0.12);
  --yellow-glow-hi: rgba(245,197,24,0.28);
  --success:        #22c55e;
  --error:          #f87171;
  --mono:           'Space Mono', monospace;
  --sans:           'DM Sans', sans-serif;
}

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
html { scroll-behavior: smooth; }

body {
  min-height: 100vh;
  background-color: var(--black);
  background-image:
    radial-gradient(ellipse 80% 40% at 50% -10%, rgba(13,27,42,0.95) 0%, transparent 70%),
    repeating-linear-gradient(0deg, transparent, transparent 39px, rgba(245,197,24,0.025) 40px),
    repeating-linear-gradient(90deg, transparent, transparent 39px, rgba(245,197,24,0.025) 40px);
  color: var(--text);
  font-family: var(--sans);
  -webkit-font-smoothing: antialiased;
}

a { color: inherit; text-decoration: none; }

::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: var(--deep); }
::-webkit-scrollbar-thumb { background: var(--dark-blue-hi); border-radius: 3px; }
::-webkit-scrollbar-thumb:hover { background: var(--yellow-dim); }

/* ── Page shell ── */
.shell { max-width: 1180px; margin: 0 auto; padding: 56px 24px 96px; }

/* ── Hero ── */
.hero { margin-bottom: 36px; animation: fadeUp 0.6s ease both; }
.eyebrow {
  display: inline-block; margin-bottom: 14px; color: var(--yellow);
  font-family: var(--mono); font-size: 11px; letter-spacing: 0.22em;
  text-transform: uppercase; padding: 4px 10px;
  border: 1px solid var(--border-hi); border-radius: 4px; background: var(--yellow-glow);
}
.title {
  font-family: var(--mono); font-size: clamp(2rem,5vw,3.8rem);
  font-weight: 700; line-height: 1.08; color: #fff; letter-spacing: -0.02em;
}
.arrow { color: var(--yellow); display: inline-block; animation: pulse 2s ease-in-out infinite; }
.subcopy { max-width: 680px; margin-top: 16px; color: var(--muted); font-size: 1rem; line-height: 1.7; }

/* ── Grid ── */
.grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 20px; margin-top: 24px; }
@media(max-width:860px){ .grid { grid-template-columns: 1fr; } }

/* ── Error card ── */
.errorCard {
  display: flex; align-items: flex-start; gap: 12px; margin-top: 24px;
  padding: 18px 20px; background: rgba(248,113,113,0.07);
  border: 1px solid rgba(248,113,113,0.3); border-radius: 14px;
  color: var(--error); font-size: 0.92rem; animation: fadeUp 0.3s ease both;
}
.errorIcon { font-size: 1.1rem; margin-top: 1px; flex-shrink: 0; }

/* ── Upload zone ── */
.zone {
  position: relative; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 10px;
  padding: 44px 24px; border: 2px dashed var(--border-hi);
  border-radius: 18px; background: var(--dark-blue); cursor: pointer;
  transition: all 0.25s ease; text-align: center;
  animation: fadeUp 0.5s 0.1s ease both; overflow: hidden;
}
.zone::before {
  content: ''; position: absolute; inset: 0; background: var(--yellow-glow);
  opacity: 0; transition: opacity 0.25s ease; border-radius: 16px;
}
.zone:hover::before { opacity: 1; }
.zone:hover { border-color: var(--yellow); transform: translateY(-2px); box-shadow: 0 0 40px var(--yellow-glow-hi); }
.zone:focus-visible { outline: 2px solid var(--yellow); outline-offset: 4px; }
.zoneBusy { cursor: not-allowed; opacity: 0.75; border-style: solid; border-color: var(--border); }
.zoneBusy:hover { transform: none; box-shadow: none; }
.zoneIconWrap {
  display: flex; align-items: center; justify-content: center;
  width: 56px; height: 56px; border-radius: 50%;
  background: var(--dark-blue-hi); border: 1px solid var(--border); color: var(--yellow);
}
.spinner {
  width: 24px; height: 24px; border: 2px solid var(--border);
  border-top-color: var(--yellow); border-radius: 50%;
  animation: spin 0.8s linear infinite; display: block;
}
.zoneHeading { font-family: var(--mono); font-size: 1.15rem; font-weight: 700; color: #fff; position: relative; }
.zoneHint { color: var(--muted); font-size: 0.88rem; line-height: 1.5; position: relative; }
.zoneBadge {
  display: inline-block; padding: 3px 10px; border-radius: 999px;
  border: 1px solid var(--border-hi); background: var(--yellow-glow);
  color: var(--yellow); font-family: var(--mono); font-size: 10px;
  letter-spacing: 0.1em; position: relative;
}

/* ── Shared card ── */
.card { background: var(--dark-blue); border: 1px solid var(--border); border-radius: 18px; padding: 22px 20px; }
.cardHeading {
  font-family: var(--mono); font-size: 0.78rem; font-weight: 700;
  letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted);
  margin-bottom: 18px; display: flex; align-items: center; gap: 8px;
}
.dot { width: 7px; height: 7px; border-radius: 50%; background: var(--yellow); display: inline-block; }

/* ── Pipeline ── */
.pipelineCard { animation: fadeUp 0.5s 0.2s ease both; }
.pipelineList { display: flex; flex-direction: column; gap: 6px; }
.step {
  display: flex; align-items: center; gap: 12px; padding: 10px 12px;
  border-radius: 10px; border: 1px solid transparent;
  transition: all 0.3s ease; background: rgba(13,27,42,0.4);
}
.stepDone { background: rgba(245,197,24,0.06); border-color: rgba(245,197,24,0.12); }
.stepActive { background: var(--yellow-glow-hi); border-color: var(--border-hi); box-shadow: 0 0 18px var(--yellow-glow); }
.stepIcon {
  display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; border-radius: 8px; font-family: var(--mono);
  font-size: 11px; font-weight: 700; flex-shrink: 0;
  background: var(--dark-blue-hi); color: var(--muted);
  border: 1px solid var(--border); transition: all 0.3s ease;
}
.stepIconDone   { background: rgba(245,197,24,0.2); color: var(--yellow); border-color: var(--border-hi); }
.stepIconActive { background: var(--yellow); color: var(--black); border-color: var(--yellow); }
.stepLabel { font-size: 0.87rem; color: var(--muted); flex: 1; transition: color 0.3s ease; }
.stepLabelActive { color: var(--text); }
.activePill {
  font-family: var(--mono); font-size: 9px; font-weight: 700;
  letter-spacing: 0.1em; text-transform: uppercase; color: var(--black);
  background: var(--yellow); padding: 2px 8px; border-radius: 999px;
  animation: blink 1.2s ease-in-out infinite;
}

/* ── Agent status ── */
.agentCard { animation: fadeUp 0.5s 0.3s ease both; }
.agentList { display: flex; flex-direction: column; gap: 10px; }
.agent {
  display: flex; align-items: center; gap: 12px; padding: 12px 14px;
  border-radius: 12px; border: 1px solid transparent;
  background: rgba(13,27,42,0.5); transition: all 0.4s ease;
}
.agentRunning {
  background: var(--yellow-glow-hi); border-color: var(--border-hi);
  box-shadow: 0 0 24px var(--yellow-glow), inset 0 0 20px var(--yellow-glow);
  animation: agentPulse 2s ease-in-out infinite;
}
.agentDone { background: rgba(245,197,24,0.05); border-color: rgba(245,197,24,0.15); }
.agentIconWrap {
  position: relative; width: 38px; height: 38px; display: flex;
  align-items: center; justify-content: center; flex-shrink: 0;
  border-radius: 10px; background: var(--dark-blue-hi);
  border: 1px solid var(--border); transition: all 0.4s ease;
}
.agentIconWrapRunning { background: rgba(245,197,24,0.15); border-color: var(--yellow); }
.agentIconWrapDone    { background: rgba(245,197,24,0.12); border-color: rgba(245,197,24,0.3); }
.agentIcon { font-family: var(--mono); font-size: 0.7rem; font-weight: 700; color: var(--muted); transition: color 0.3s ease; z-index: 1; }
.agentIconActive { color: var(--yellow); }
.ring { position: absolute; inset: -4px; border-radius: 13px; border: 2px solid var(--yellow); animation: ringPulse 1.4s ease-out infinite; }
.agentInfo { flex: 1; display: flex; flex-direction: column; gap: 2px; }
.agentName { font-size: 0.88rem; font-weight: 600; color: var(--muted); transition: color 0.3s ease; }
.agentNameActive { color: var(--text); }
.agentRole { font-family: var(--mono); font-size: 0.68rem; color: var(--dark-blue-hi); letter-spacing: 0.04em; transition: color 0.3s ease; }
.agentRoleRunning { color: rgba(245,197,24,0.5); }
.agentRoleDone    { color: var(--muted); }
.pill {
  font-family: var(--mono); font-size: 9px; font-weight: 700;
  letter-spacing: 0.1em; text-transform: uppercase; padding: 3px 9px;
  border-radius: 999px; border: 1px solid var(--border);
  color: var(--muted); background: var(--dark-blue-hi); flex-shrink: 0;
}
.pillRunning { color: var(--black); background: var(--yellow); border-color: var(--yellow); animation: blink 1.2s ease-in-out infinite; }
.pillDone    { color: var(--yellow); background: rgba(245,197,24,0.12); border-color: rgba(245,197,24,0.3); }

/* ── Console log ── */
.consoleCard {
  background: var(--dark-blue); border: 1px solid var(--border);
  border-radius: 18px; padding: 22px 20px; min-height: 320px;
  max-height: 380px; overflow-y: auto; font-family: var(--mono);
  animation: fadeUp 0.5s 0.4s ease both;
}
.consoleHeading {
  font-family: var(--mono); font-size: 0.78rem; font-weight: 700;
  letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted);
  margin-bottom: 16px; display: flex; align-items: center; gap: 8px;
  position: sticky; top: 0; background: var(--dark-blue);
  padding-bottom: 8px; border-bottom: 1px solid var(--border);
}
.consoleDot { width: 7px; height: 7px; border-radius: 50%; background: var(--yellow); display: inline-block; animation: blink 2s ease-in-out infinite; }
.consoleEmpty { color: var(--dark-blue-hi); font-size: 0.82rem; padding: 8px 0; animation: blink 1.8s ease-in-out infinite; }
.consoleLine {
  display: flex; gap: 10px; padding: 8px 0;
  border-bottom: 1px solid rgba(255,255,255,0.04);
  font-size: 0.78rem; color: #7a9ab8; line-height: 1.5;
  animation: slideIn 0.25s ease both;
}
.consoleLine:last-child { border-bottom: none; }
.consolePrompt { color: var(--yellow); flex-shrink: 0; user-select: none; }

/* ── Result card ── */
.resultCard {
  margin-top: 28px; background: var(--dark-blue);
  border: 1px solid rgba(245,197,24,0.25); border-radius: 18px;
  overflow: hidden; box-shadow: 0 0 60px rgba(245,197,24,0.06);
  animation: fadeUp 0.5s ease both;
}
.resultHeader { padding: 24px 24px 0; }
.successBadge {
  display: inline-flex; align-items: center; gap: 8px; padding: 5px 14px;
  border-radius: 999px; background: rgba(34,197,94,0.12);
  border: 1px solid rgba(34,197,94,0.3); color: #4ade80;
  font-family: var(--mono); font-size: 0.78rem; font-weight: 700;
  letter-spacing: 0.06em; margin-bottom: 12px;
}
.warningBadge {
  display: inline-flex; align-items: center; gap: 8px; padding: 5px 14px;
  border-radius: 999px; background: rgba(245,197,24,0.12);
  border: 1px solid rgba(245,197,24,0.3); color: var(--yellow);
  font-family: var(--mono); font-size: 0.78rem; font-weight: 700;
  letter-spacing: 0.06em; margin-bottom: 12px;
}
.resultMeta { font-size: 0.88rem; color: var(--muted); margin-bottom: 6px; }
.resultCount { font-size: 0.9rem; color: var(--text); }
.resultCountNum { font-family: var(--mono); font-size: 1.6rem; font-weight: 700; color: var(--yellow); margin-right: 6px; }
.resultActions { display: flex; flex-wrap: wrap; gap: 10px; padding: 16px 24px 20px; border-bottom: 1px solid var(--border); }
.btn {
  display: inline-flex; align-items: center; gap: 7px; padding: 9px 18px;
  border-radius: 9px; font-family: var(--mono); font-size: 0.78rem;
  font-weight: 700; letter-spacing: 0.05em; cursor: pointer;
  border: 1px solid transparent; transition: all 0.2s ease; text-decoration: none;
  background: none;
}
.btnPrimary   { background: var(--yellow); color: var(--black); border-color: var(--yellow); }
.btnPrimary:hover { background: var(--yellow-dim); border-color: var(--yellow-dim); }
.btnSecondary { background: transparent; color: var(--yellow); border-color: var(--border-hi); }
.btnSecondary:hover { background: var(--yellow-glow); }
.btnGhost     { background: var(--dark-blue-hi); color: var(--text); border-color: var(--border); }
.btnGhost:hover { border-color: var(--yellow); color: var(--yellow); }
.tableSection { border-top: 1px solid var(--border); animation: fadeDown 0.3s ease both; }
.previewBlock { border-top: 1px solid var(--border); padding: 20px 24px 24px; }
.previewTitle { margin-bottom: 10px; color: var(--yellow); font-family: var(--mono); font-size: 0.78rem; font-weight: 700; letter-spacing: 0.06em; }
.previewText {
  margin: 0; max-height: 340px; overflow: auto; padding: 16px;
  border-radius: 12px; background: var(--dark-blue-hi); border: 1px solid var(--border);
  color: var(--text); font-family: var(--mono); font-size: 0.8rem;
  line-height: 1.55; white-space: pre-wrap; word-break: break-word;
}

/* ── Test case table ── */
.tcWrap { display: flex; flex-direction: column; }
.tcToolbar { display: flex; align-items: center; justify-content: space-between; padding: 14px 20px; border-bottom: 1px solid var(--border); flex-wrap: wrap; gap: 10px; }
.tcMeta { display: flex; align-items: baseline; gap: 6px; }
.tcCount      { font-family: var(--mono); font-size: 1.4rem; font-weight: 700; color: var(--yellow); }
.tcCountLabel { font-size: 0.82rem; color: var(--muted); }
.tcFiltered   { font-size: 0.75rem; color: var(--muted); font-style: italic; }
.tcSearchWrap { position: relative; display: flex; align-items: center; }
.tcSearchIcon { position: absolute; left: 10px; color: var(--muted); pointer-events: none; }
.tcSearch {
  background: var(--dark-blue-hi); border: 1px solid var(--border); border-radius: 8px;
  padding: 7px 12px 7px 30px; color: var(--text); font-family: var(--mono);
  font-size: 0.78rem; width: 220px; transition: border-color 0.2s;
}
.tcSearch:focus { outline: none; border-color: var(--yellow); }
.tcSearch::placeholder { color: var(--muted); }
.tcTableWrap { overflow-x: auto; }
.tcTable { width: 100%; border-collapse: collapse; font-size: 0.82rem; }
.tcTable thead tr { border-bottom: 1px solid var(--border-hi); }
.tcTable th { padding: 10px 14px; text-align: left; font-family: var(--mono); font-size: 0.7rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--yellow); white-space: nowrap; background: rgba(245,197,24,0.04); }
.tcTable tbody tr { border-bottom: 1px solid rgba(255,255,255,0.04); transition: background 0.15s ease; }
.tcTable tbody tr:hover { background: var(--yellow-glow); }
.tcTable tbody tr:last-child { border-bottom: none; }
.tcTable td { padding: 11px 14px; color: var(--text); vertical-align: top; line-height: 1.5; max-width: 220px; }
.tcEmpty { text-align: center; color: var(--muted); padding: 32px !important; font-family: var(--mono); font-size: 0.8rem; }
.tcPagination { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 14px 20px; border-top: 1px solid var(--border); }
.pgBtn { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: 7px; border: 1px solid var(--border); background: var(--dark-blue-hi); color: var(--text); font-family: var(--mono); font-size: 0.9rem; cursor: pointer; transition: all 0.2s ease; }
.pgBtn:hover:not(:disabled) { border-color: var(--yellow); color: var(--yellow); }
.pgBtn:disabled { opacity: 0.3; cursor: not-allowed; }
.pgInfo { font-family: var(--mono); font-size: 0.78rem; color: var(--muted); padding: 0 6px; }
.pgInfo strong { color: var(--yellow); }

/* ── Keyframes ── */
@keyframes fadeUp   { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
@keyframes fadeDown { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }
@keyframes pulse    { 0%,100%{opacity:1} 50%{opacity:0.4} }
@keyframes spin     { to{transform:rotate(360deg)} }
@keyframes blink    { 0%,100%{opacity:1} 50%{opacity:0.3} }
@keyframes slideIn  { from{opacity:0;transform:translateX(-8px)} to{opacity:1;transform:translateX(0)} }
@keyframes agentPulse {
  0%,100%{box-shadow:0 0 20px var(--yellow-glow),inset 0 0 16px var(--yellow-glow)}
  50%    {box-shadow:0 0 40px var(--yellow-glow-hi),inset 0 0 28px var(--yellow-glow)}
}
@keyframes ringPulse { 0%{transform:scale(1);opacity:0.8} 100%{transform:scale(1.5);opacity:0} }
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
    style.textContent = GLOBAL_CSS;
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
function Pipeline({ activeStep }: { activeStep: number }) {
  return (
    <div className="card pipelineCard">
      <h3 className="cardHeading">
        <span className="dot" /> Processing Pipeline
      </h3>
      <div className="pipelineList">
        {PIPELINE_STEPS.map((label, index) => {
          const done = index < activeStep;
          const active = index === activeStep;

          return (
            <div
              key={label}
              className={`step${done ? " stepDone" : ""}${active ? " stepActive" : ""}`}
            >
              <span className={`stepIcon${done ? " stepIconDone" : ""}${active ? " stepIconActive" : ""}`}>
                {done ? "OK" : active ? ">" : String(index + 1).padStart(2, "0")}
              </span>
              <span className={`stepLabel${active || done ? " stepLabelActive" : ""}`}>{label}</span>
              {active && <span className="activePill">Running</span>}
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

          return (
            <div
              key={agent.label}
              className={`agent${state === "running" ? " agentRunning" : ""}${state === "done" ? " agentDone" : ""}`}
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
        <div className="consoleEmpty">_ awaiting file upload</div>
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
      const response = await fetch("http://127.0.0.1:8000/generate-testcases/", {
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
      const txtDownload = typeof data.txt_download === "string" ? data.txt_download : "";
      const excelDownload = typeof data.excel_download === "string" ? data.excel_download : "";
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
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setError(msg);
      setLogs((cur) => [...cur, `Generation failed: ${msg}`]);
    }
  };

  return (
    <>
      <StyleInjector />
      <main className="shell">
        <div className="hero">
          <span className="eyebrow">AI QA Automation</span>
          <h1 className="title">
            SRS <span className="arrow">→</span> Test Case Generator
          </h1>
          <p className="subcopy">
            Upload an SRS document, watch the multi-agent pipeline process it in real
            time, then preview and download your structured test cases as TXT or Excel.
          </p>
        </div>

        <FileUpload onUpload={uploadFile} isProcessing={status === "processing"} />

        <div className="grid">
          <Pipeline activeStep={step} />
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