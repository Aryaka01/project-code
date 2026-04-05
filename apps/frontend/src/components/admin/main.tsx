import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import TestCaseGenerator from "TestCaseGeneration";
// import TestCaseGenerator from "./TestCaseGeneration";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TestCaseGenerator />
  </StrictMode>
);
