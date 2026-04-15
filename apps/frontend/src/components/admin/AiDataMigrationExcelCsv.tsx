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

  const [singleFile, setSingleFile] =
    useState<File | null>(null);

  const [singlePreview, setSinglePreview] =
    useState<PreviewItem | null>(null);

  const [status, setStatus] =
    useState("");

  const [flagColumn, setFlagColumn] =
    useState("");

  const [flagValue, setFlagValue] =
    useState(1);

  const [dark] =
    useState(false);

  const isValidFile = (
    file: File
  ) => {
    return (
      file.name.endsWith(".csv") ||
      file.name.endsWith(".xlsx")
    );
  };

  const handleFiles = (
  selected: File[]
) => {
  const valid =
    selected.filter(
      isValidFile
    );

  if (
    valid.length !==
    selected.length
  ) {
    alert(
      "Only Excel/CSV files allowed"
    );
  }

  setFiles((prev) => [
    ...prev,
    ...valid
  ]);

  valid.forEach(previewFile);
};

  const handleSingleFile = (
    file: File
  ) => {
    if (!isValidFile(file)) {
      alert(
        "Only Excel/CSV files allowed"
      );
      return;
    }

    setSingleFile(file);
    previewSingleFile(file);
  };

  const removeFile = (
    index: number
  ) => {
    const updated = [
      ...files
    ];

    const removed =
      updated[index];

    updated.splice(index, 1);

    setFiles(updated);

    setPreviewData((prev) =>
      prev.filter(
        (item) =>
          item.fileName !==
          removed.name
      )
    );
  };

  const previewFile = (
    file: File
  ) => {
    const reader =
      new FileReader();

    const isCSV =
      file.name.endsWith(
        ".csv"
      );

    reader.onload = (e) => {
      let workbook;

      if (isCSV) {
        workbook =
          XLSX.read(
            e.target?.result,
            {
              type:
                "string"
            }
          );
      } else {
        const data =
          new Uint8Array(
            e.target
              ?.result as ArrayBuffer
          );

        workbook =
          XLSX.read(
            data,
            {
              type:
                "array"
            }
          );
      }

      const sheet =
        workbook.Sheets[
          workbook
            .SheetNames[0]
        ];

      const json =
        XLSX.utils.sheet_to_json(
          sheet,
          {
            header: 1
          }
        );

      if (!json.length)
        return;

      setPreviewData(
        (prev) => [
          ...prev,
          {
            fileName:
              file.name,
            rows:
              json.slice(
                0,
                6
              )
          }
        ]
      );
    };

    if (isCSV)
      reader.readAsText(
        file
      );
    else
      reader.readAsArrayBuffer(
        file
      );
  };

  const previewSingleFile =
    (
      file: File
    ) => {
      const reader =
        new FileReader();

      const isCSV =
        file.name.endsWith(
          ".csv"
        );

      reader.onload = (
        e
      ) => {
        let workbook;

        if (isCSV) {
          workbook =
            XLSX.read(
              e.target
                ?.result,
              {
                type:
                  "string"
              }
            );
        } else {
          const data =
            new Uint8Array(
              e.target
                ?.result as ArrayBuffer
            );

          workbook =
            XLSX.read(
              data,
              {
                type:
                  "array"
              }
            );
        }

        const sheet =
          workbook.Sheets[
            workbook
              .SheetNames[0]
          ];

        const json =
          XLSX.utils.sheet_to_json(
            sheet,
            {
              header: 1
            }
          );

        if (!json.length)
          return;

        setSinglePreview(
          {
            fileName:
              file.name,
            rows:
              json.slice(
                0,
                6
              )
          }
        );
      };

      if (isCSV)
        reader.readAsText(
          file
        );
      else
        reader.readAsArrayBuffer(
          file
        );
    };

  const migrate =
    async () => {
      if (!flagColumn) {
        setStatus(
          "⚠️ Enter column name"
        );
        return;
      }

      setStatus(
        "⏳ Migrating..."
      );
    };

  return (
    <div
      className={`migration-page ${
        dark
          ? "dark"
          : ""
      }`}
    >
      <main>

        <div className="upload-wrapper">

          {/* LEFT BOX */}
          <div className="upload-box">

            <label className="upload-title">
              Upload an Excel/CSV file
            </label>

            <label className="custom-file-upload">
              <span className="choose-btn">
                Choose Files
              </span>

              <span className="file-text">
                {files.length >
                0
                  ? `${files.length} file(s) chosen`
                  : "No files chosen"}
              </span>

              <input
                type="file"
                multiple
                accept=".csv,.xlsx"
                onChange={(e) =>
                  handleFiles(
                    Array.from(
                      e.target
                        .files ||
                        []
                    )
                  )
                }
              />
            </label>

            {files.length >
              0 && (
              <p className="uploaded-label">
                Uploaded Files :-
              </p>
            )}

            <div>
              {files.map(
                (
                  file,
                  i
                ) => (
                  <div
                    key={
                      i
                    }
                    className="file-item"
                  >
                    <span>
                      {
                        file.name
                      }
                    </span>

                    <button
                      onClick={() =>
                        removeFile(
                          i
                        )
                      }
                    >
                      X
                    </button>
                  </div>
                )
              )}
            </div>

          </div>

          {/* RIGHT BOX */}
          <div className="upload-box">

            <label className="upload-title">
              Upload Reference File
            </label>

            <label className="custom-file-upload">
              <span className="choose-btn">
                Choose File
              </span>

              <span className="file-text">
                {singleFile
                  ? singleFile.name
                  : "No file chosen"}
              </span>

              <input
                type="file"
                accept=".csv,.xlsx"
                onChange={(e) => {
                  const file =
                    e.target
                      .files?.[0];

                  if (
                    file
                  ) {
                    handleSingleFile(
                      file
                    );
                  }
                }}
              />
            </label>

            {singleFile && (
              <p className="uploaded-label">
                Uploaded File :-
              </p>
            )}

            {singleFile && (
              <div className="file-item">
                <span>
                  {
                    singleFile.name
                  }
                </span>

                <button
                  onClick={() => {
                    setSingleFile(
                      null
                    );
                    setSinglePreview(
                      null
                    );
                  }}
                >
                  X
                </button>
              </div>
            )}

          </div>

        </div>

        <div className="buttons">
          <button>
            Analyze
          </button>

          <button
            onClick={
              migrate
            }
          >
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
            value={
              flagColumn
            }
            onChange={(e) =>
              setFlagColumn(
                e.target
                  .value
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
            value={
              flagValue
            }
            onChange={(e) =>
              setFlagValue(
                Number(
                  e.target
                    .value
                )
              )
            }
          />

        </div>

        <div className="status">
          {status}
        </div>

        {/* LEFT PREVIEWS */}
        {previewData.map(
          (
            item,
            index
          ) => (
            <div
              key={
                index
              }
              className="preview-box"
            >
              <h3>
                📊{" "}
                {
                  item.fileName
                }{" "}
                (
                Top{" "}
                {item.rows
                  .length -
                  1}{" "}
                Rows)
              </h3>

              <table>
                <thead>
                  <tr>
                    {item.rows[0]?.map(
                      (
                        col: any,
                        i: number
                      ) => (
                        <th
                          key={
                            i
                          }
                        >
                          {
                            col
                          }
                        </th>
                      )
                    )}
                  </tr>
                </thead>

                <tbody>
                  {item.rows
                    .slice(
                      1
                    )
                    .map(
                      (
                        row,
                        i
                      ) => (
                        <tr
                          key={
                            i
                          }
                        >
                          {item.rows[0].map(
                            (
                              _: any,
                              j: number
                            ) => (
                              <td
                                key={
                                  j
                                }
                              >
                                {row[
                                  j
                                ] ===
                                  undefined ||
                                row[
                                  j
                                ] ===
                                  null ||
                                row[
                                  j
                                ] ===
                                  ""
                                  ? "NA"
                                  : row[
                                      j
                                    ]}
                              </td>
                            )
                          )}
                        </tr>
                      )
                    )}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* RIGHT PREVIEW */}
        {singlePreview && (
          <div className="preview-box">

            <h3>
              📊{" "}
              {
                singlePreview.fileName
              }{" "}
              (
              Top{" "}
              {singlePreview
                .rows
                .length -
                1}{" "}
              Rows)
            </h3>

            <table>
              <thead>
                <tr>
                  {singlePreview.rows[0]?.map(
                    (
                      col: any,
                      i: number
                    ) => (
                      <th
                        key={
                          i
                        }
                      >
                        {
                          col
                        }
                      </th>
                    )
                  )}
                </tr>
              </thead>

              <tbody>
                {singlePreview.rows
                  .slice(
                    1
                  )
                  .map(
                    (
                      row,
                      i
                    ) => (
                      <tr
                        key={
                          i
                        }
                      >
                        {singlePreview.rows[0].map(
                          (
                            _: any,
                            j: number
                          ) => (
                            <td
                              key={
                                j
                              }
                            >
                              {row[
                                j
                              ] ===
                                undefined ||
                              row[
                                j
                              ] ===
                                null ||
                              row[
                                j
                              ] ===
                                ""
                                ? "NA"
                                : row[
                                    j
                                  ]}
                            </td>
                          )
                        )}
                      </tr>
                    )
                  )}
              </tbody>
            </table>

          </div>
        )}

      </main>
    </div>
  );
}