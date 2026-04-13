"use client";

import "./migration.css";
import { useState } from "react";
import * as XLSX from "xlsx";

type PreviewItem = {
  fileName: string;
  rows: any[];
};

export default function AiDataMigrationCreateScript() {
  const [files, setFiles] = useState<File[]>([]);
  const [previewData, setPreviewData] = useState<PreviewItem[]>([]);
  const [status, setStatus] = useState("");
  const [flagColumn, setFlagColumn] = useState("");
  const [flagValue, setFlagValue] = useState(1);
  const [dark, setDark] = useState(false);

  const BASE_URL = "http://localhost:8001";

  const isValidFile = (file: File) => {
    return (
      file.name.endsWith(".csv") ||
      file.name.endsWith(".xlsx")
    );
  };

  const handleFiles = (selected: File[]) => {
    const valid = selected.filter(isValidFile);

    if (valid.length !== selected.length) {
      alert("Only Excel/CSV files allowed");
    }

    setFiles((prev) => [...prev, ...valid]);

    valid.forEach(previewFile);
  };

  const removeFile = (index: number) => {
    const removed = files[index];

    const updated = [...files];
    updated.splice(index, 1);

    setFiles(updated);

    setPreviewData((prev) =>
      prev.filter(
        (item) => item.fileName !== removed.name
      )
    );
  };

  const previewFile = async (file: File) => {
    const reader = new FileReader();

    const isCSV = file.name.endsWith(".csv");

    reader.onload = (e) => {
      let workbook;

      if (isCSV) {
        workbook = XLSX.read(
          e.target?.result,
          { type: "string" }
        );
      } else {
        const data = new Uint8Array(
          e.target?.result as ArrayBuffer
        );

        workbook = XLSX.read(data, {
          type: "array"
        });
      }

      const sheet =
        workbook.Sheets[
          workbook.SheetNames[0]
        ];

      const json =
        XLSX.utils.sheet_to_json(sheet, {
          header: 1
        });

      if (!json.length) return;

      const topRows = json.slice(0, 6);

      setPreviewData((prev) => [
        ...prev,
        {
          fileName: file.name,
          rows: topRows
        }
      ]);
    };

    if (isCSV) reader.readAsText(file);
    else reader.readAsArrayBuffer(file);
  };

  const migrate = async () => {
    if (!flagColumn) {
      setStatus("⚠️ Enter column name");
      return;
    }

    setStatus("⏳ Migrating...");
  };

  return (
    <div className={`migration-page ${dark ? "dark" : ""}`}>
      <main>

        <div className="upload-box">
          <label
            className="upload-title"
            style={{
              marginBottom: "18px",
              display: "block"
            }}
          >
            Upload an Excel/CSV file
          </label>

          <input
            type="file"
            multiple
            accept=".csv,.xlsx"
            onChange={(e) =>
              handleFiles(
                Array.from(
                  e.target.files || []
                )
              )
            }
          />

          {files.length > 0 && (
            <p style={{ color: "white" }}>
              {files.length} file(s)
              selected
            </p>
          )}

          <div>
            {files.map((file, i) => (
              <div
                key={i}
                className="file-item"
              >
                <span>{file.name}</span>

                <button
                  onClick={() =>
                    removeFile(i)
                  }
                >
                  X
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="buttons">
          <button>Analyze</button>

          <button onClick={migrate}>
            Migrate
          </button>
        </div>

        <div className="flag-box migration">
          <label>
            <b className="flag-label-color">
              Column Name:
            </b>
          </label>

          <input
            value={flagColumn}
            onChange={(e) =>
              setFlagColumn(
                e.target.value
              )
            }
          />

          <label>
            <b className="flag-label-color">
              Migrated Value:
            </b>
          </label>

          <input
            type="number"
            value={flagValue}
            onChange={(e) =>
              setFlagValue(
                Number(
                  e.target.value
                )
              )
            }
          />
        </div>

        <div className="status">
          {status}
        </div>

        {previewData.map(
          (item, fileIndex) => (
            <div
              key={fileIndex}
              className="preview-box"
            >
              <h3>
  📊 {item.fileName} (
  Top {item.rows.length - 1}{" "}
  {item.rows.length - 1 === 1
    ? "Row"
    : "Rows"}
  )
</h3>

              <table>
                <thead>
                  <tr>
                    {item.rows[0]?.map(
                      (
                        col: any,
                        i: number
                      ) => (
                        <th key={i}>
                          {col}
                        </th>
                      )
                    )}
                  </tr>
                </thead>

                <tbody>
  {item.rows.slice(1).map((row, i) => (
    <tr key={i}>
      {item.rows[0].map(
        (_: any, j: number) => (
          <td key={j}>
            {row[j] === undefined ||
            row[j] === null ||
            row[j] === ""
              ? "NA"
              : row[j]}
          </td>
        )
      )}
    </tr>
  ))}
</tbody>
              </table>
            </div>
          )
        )}
      </main>
    </div>
  );
}