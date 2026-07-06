require("dotenv").config()

const express = require("express");
const path = require("path");
const multer = require("multer");
const fs = require("fs");
const XLSX = require("xlsx");
const { mapColumns } = require("./services/columnMapper");
const { enrichRows } = require("./services/rowEnricher");
const { partClasses } = require("./services/partClasses");
const { addAdditionalRows } = require("./services/additionalRows");
const { ensureLineColumn } = require("./services/lineHandler");
const { mappingOptions } = require("./services/mappingOptions");
const { buildSuggestedMappings } = require("./services/columnMappingGuesser");
const { buildMappedRows } = require("./services/mappedRowBuilder");
const { expandAlternateMpns } = require("./services/expandAlternateMpns");
const { validateRows } = require("./services/validationService");

const { lookupProductByMpn } = require("./services/digikeyService")

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.urlencoded({
  extended: true,
  limit: "10mb",
  parameterLimit: 50000
}));

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  }
});

const upload = multer({ storage: storage });

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.render("index");
});

app.post("/upload", upload.single("bomFile"), (req, res) => {
  if (!req.file) {
    return res.send("No file uploaded");
  }

  const filePath = req.file.path;
  const fileExtension = path.extname(req.file.originalname).toLowerCase();

  let rows = [];

  try {
    if (fileExtension !== ".xlsx" && fileExtension !== ".csv") {
      return res.send("Unsupported file type");
    }

    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    const rawRows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: ""
    });

    const headerRowIndex = rawRows.findIndex((row) => {
      const normalizedRow = row.map(cell => String(cell).toLowerCase().trim());

      return (
        normalizedRow.includes("description") ||
        normalizedRow.includes("qty") ||
        normalizedRow.includes("quantity") ||
        normalizedRow.includes("mfr pn") ||
        normalizedRow.includes("designator") ||
        normalizedRow.includes("libref")
      );
    });

    if (headerRowIndex === -1) {
      return res.send("Could not find header row in file");
    }

    const headers = rawRows[headerRowIndex];
    const dataRows = rawRows.slice(headerRowIndex + 1);

    rows = dataRows
      .map((row) => {
        const rowObject = {};

        headers.forEach((header, index) => {
          rowObject[header] = row[index] ?? "";
        });

        return rowObject;
      })
      .filter((rowObject) => {
        return Object.values(rowObject).some((value) => {
          return String(value).trim() !== "";
        });
      });

    const bomHeaders = rows.length > 0 ? Object.keys(rows[0]) : [];
    const suggestedMappings = buildSuggestedMappings(bomHeaders);
    const previewRows = rows.slice(0, 12);

    res.render("map-columns", {
      fileName: req.file.originalname,
      uploadedFilePath: filePath,
      headers: bomHeaders,
      previewRows: previewRows,
      mappingOptions: mappingOptions,
      suggestedMappings: suggestedMappings
    });
  } catch (error) {
    console.error(error);
    res.send("Error reading file");
  }
});

app.post("/process-mapped-columns", (req, res) => {
  try {
    const uploadedFilePath = req.body.uploadedFilePath;
    const originalFileName = req.body.originalFileName;

    if (!uploadedFilePath) {
      return res.send("Uploaded file path is missing");
    }

    const workbook = XLSX.readFile(uploadedFilePath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    const rawRows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: ""
    });

    const headerRowIndex = rawRows.findIndex((row) => {
      const normalizedRow = row.map(cell => String(cell).toLowerCase().trim());

      return (
        normalizedRow.includes("description") ||
        normalizedRow.includes("qty") ||
        normalizedRow.includes("quantity") ||
        normalizedRow.includes("mfr pn") ||
        normalizedRow.includes("designator") ||
        normalizedRow.includes("ref des") ||
        normalizedRow.includes("libref")
      );
    });

    if (headerRowIndex === -1) {
      return res.send("Could not find header row in file");
    }

    const headers = rawRows[headerRowIndex];
    const dataRows = rawRows.slice(headerRowIndex + 1);

    const rows = dataRows
      .map((row) => {
        const rowObject = {};

        headers.forEach((header, index) => {
          rowObject[header] = row[index] ?? "";
        });

        return rowObject;
      })
      .filter((rowObject) => {
        return Object.values(rowObject).some((value) => {
          return String(value).trim() !== "";
        });
      });

    const selectedMappings = {};

    Object.keys(req.body).forEach((key) => {
      if (key.startsWith("mapping_")) {
        const originalHeader = key.replace("mapping_", "");
        selectedMappings[originalHeader] = req.body[key];
      }
    });

    const mappedRows = buildMappedRows(rows, selectedMappings);

    // First make sure Line exists BEFORE expanding alternate MPNs
    let columns = mapColumns(mappedRows);
    const { rows: rowsWithLine, lineColumnName } = ensureLineColumn(mappedRows, columns);

    if (!columns.line) {
      columns.line = lineColumnName;
    }

    // Now expand rows, so cloned rows inherit the same Line value
    const expandedRows = expandAlternateMpns(rowsWithLine);

    // Re-map columns after expansion
    columns = mapColumns(expandedRows);

    const enrichedRows = enrichRows(expandedRows, columns);
    const withExtraRows = addAdditionalRows(enrichedRows, columns);

    // Final pass only to preserve/fill line values if needed
    const { rows: finalRows } = ensureLineColumn(withExtraRows, columns);

    if (!columns.line) {
      columns.line = lineColumnName;
    }

    console.log("=== PROCESS MAPPED COLUMNS ===");
    console.log(finalRows[0]);

    const { validatedRows, reportLines } = validateRows(finalRows, columns);

    const rowsWithDigikeyColumns = validatedRows.map((row) => ({
      ...row,
      "DigiKey Photo": row.__digikey?.photoUrl || "",
      "DigiKey Description": row.__digikey?.description || "",
      "DigiKey Package": row.__digikey?.packageType || "",
      "DigiKey Mounting": row.__digikey?.mountingType || "",
      "DigiKey Manufacturer": row.__digikey?.manufacturer || "",
      "DigiKey Part Number": row.__digikey?.digikeyPartNumber || "",
      "DigiKey MPN": row.__digikey?.manufacturerPartNumber || "",
      "DigiKey URL": row.__digikey?.productUrl || "",
    }));

    fs.writeFileSync(
      path.join(__dirname, "temp", "savedRows.json"),
      JSON.stringify(validatedRows, null, 2)
    );

    const originalColumns =
      rowsWithDigikeyColumns.length > 0
        ? Object.keys(rowsWithDigikeyColumns[0]).filter((column) => !column.startsWith("__"))
        : [];

const priorityColumns = [
  columns.line || "Line",
  columns.quantity,
  columns.mpn,
  columns.designator,
  columns.description,
  "Part Class",
  "Classification Reason",
  "No of Leads",
  "Install",
  "Purchase",
  "DigiKey Photo",
  "DigiKey Description",
  "DigiKey Package",
  "DigiKey Mounting",
  "DigiKey Manufacturer",
  "DigiKey Part Number",
  "DigiKey MPN",
  "DigiKey URL"
].filter(Boolean);

    const remainingColumns = originalColumns.filter(
      (column) => !priorityColumns.includes(column)
    );

    const tableColumns = [
      ...priorityColumns,
      "Validation Notes",
      ...remainingColumns.filter((column) => column !== "Validation Notes")
    ];

    res.render("review", {
      fileName: originalFileName,
      rows: rowsWithDigikeyColumns,
      columns: columns,
      partClasses: partClasses,
      tableColumns: tableColumns,
      reportLines: reportLines
    });
  } catch (error) {
    console.error(error);
    res.send("Error processing mapped columns");
  }
});

app.post("/save-review", (req, res) => {
  try {
    const body = req.body;

console.log("DELETE FIELDS:", Object.keys(body).filter((key) => key.startsWith("delete_")));
console.log("DELETED TRUE:", Object.keys(body).filter((key) => key.startsWith("delete_") && body[key] === "true"));



    const groupedRows = {};

    Object.keys(body).forEach((fieldName) => {
      if (fieldName.startsWith("partClass_")) {
        const rowIndex = fieldName.split("_")[1];
        groupedRows[rowIndex] = groupedRows[rowIndex] || {};
        groupedRows[rowIndex]["Part Class"] = body[fieldName];

      } else if (fieldName.startsWith("install_")) {
        const rowIndex = fieldName.split("_")[1];
        groupedRows[rowIndex] = groupedRows[rowIndex] || {};
        groupedRows[rowIndex]["Install"] = body[fieldName] === "true";

      } else if (fieldName.startsWith("purchase_")) {
        const rowIndex = fieldName.split("_")[1];
        groupedRows[rowIndex] = groupedRows[rowIndex] || {};
        groupedRows[rowIndex]["Purchase"] = body[fieldName] === "true";

      } else if (fieldName.startsWith("leads_")) {
        const rowIndex = fieldName.split("_")[1];
        groupedRows[rowIndex] = groupedRows[rowIndex] || {};
        groupedRows[rowIndex]["No of Leads"] = body[fieldName];

      } else if (fieldName.startsWith("quantity_")) {
        const rowIndex = fieldName.split("_")[1];
        groupedRows[rowIndex] = groupedRows[rowIndex] || {};

        const originalKey = Object.keys(body).find(
          (key) => key === `original_${rowIndex}_Quantity`
        );
        groupedRows[rowIndex]["Quantity"] = body[fieldName];

      } else if (fieldName.startsWith("mpn_")) {
        const rowIndex = fieldName.split("_")[1];
        groupedRows[rowIndex] = groupedRows[rowIndex] || {};
        groupedRows[rowIndex]["MPN"] = body[fieldName];

      } else if (fieldName.startsWith("designator_")) {
        const rowIndex = fieldName.split("_")[1];
        groupedRows[rowIndex] = groupedRows[rowIndex] || {};
        groupedRows[rowIndex]["Designator"] = body[fieldName];

      } else if (fieldName.startsWith("original_")) {
        const parts = fieldName.split("_");
        const rowIndex = parts[1];
        const originalKey = parts.slice(2).join("_");

        groupedRows[rowIndex] = groupedRows[rowIndex] || {};

        // Don't overwrite edited fields with hidden originals
        if (
          originalKey === "Quantity" && groupedRows[rowIndex]["Quantity"] !== undefined
        ) {
          return;
        }

        if (
          originalKey === "MPN" && groupedRows[rowIndex]["MPN"] !== undefined
        ) {
          return;
        }

        if (
          originalKey === "Designator" && groupedRows[rowIndex]["Designator"] !== undefined
        ) {
          return;
        }

        groupedRows[rowIndex][originalKey] = body[fieldName];
      }
    });

   const deletedRowIndexes = new Set(
  Object.keys(body)
    .filter((fieldName) => fieldName.startsWith("delete_") && body[fieldName] === "true")
    .map((fieldName) => fieldName.split("_")[1])
);

const savedRows = Object.keys(groupedRows)
  .filter((rowIndex) => !deletedRowIndexes.has(rowIndex))
  .sort((a, b) => Number(a) - Number(b))
  .map((rowIndex) => {
    const row = groupedRows[rowIndex];

    if (row["Part Class"] === "Other DO NOT PLACE") {
      row["Install"] = false;
      row["Purchase"] = false;
      row["Quantity"] = 0;
    }

    return row;
  });

const lineColumnName = "Line";
const lineMap = new Map();
let nextLineNumber = 1;

savedRows.forEach((row) => {
  const oldLine = String(row[lineColumnName] || "").trim();

  if (!lineMap.has(oldLine)) {
    lineMap.set(oldLine, nextLineNumber);
    nextLineNumber += 1;
  }

  row[lineColumnName] = lineMap.get(oldLine);
});

    const columns = mapColumns(savedRows);
    const { validatedRows, reportLines } = validateRows(savedRows, columns);

    const originalColumns =
      validatedRows.length > 0
        ? Object.keys(validatedRows[0]).filter((column) => !column.startsWith("__"))
        : [];

    const priorityColumns = [
  columns.line || "Line",
  columns.quantity,
  columns.mpn,
  columns.designator,
  columns.description,
  "Part Class",
  "Classification Reason",
  "No of Leads",
  "Install",
  "Purchase"
].filter(Boolean);

    const remainingColumns = originalColumns.filter(
      (column) =>
        !priorityColumns.includes(column) &&
        column !== "Validation Notes" &&
        column !== "__customerIssues" &&
        column !== "__errorFlags" &&
        column !== "__isAddedRow"
    );

    const tableColumns = [
      ...priorityColumns,
      "Validation Notes",
      ...remainingColumns.filter((column) => column !== "Validation Notes")
    ];

    fs.writeFileSync(
      path.join(__dirname, "temp", "savedRows.json"),
      JSON.stringify(validatedRows, null, 2)
    );

    res.render("review", {
      fileName: "Reviewed BOM",
      rows: validatedRows,
      columns: columns,
      partClasses: partClasses,
      tableColumns: tableColumns,
      reportLines: reportLines
    });
  } catch (error) {
    console.error(error);
    res.send("Error saving review");
  }
});

app.get("/review-saved", (req, res) => {
  try {
    const savedRowsPath = path.join(__dirname, "temp", "savedRows.json");

    if (!fs.existsSync(savedRowsPath)) {
      return res.status(400).send("No saved review data found.");
    }

    const savedRows = JSON.parse(fs.readFileSync(savedRowsPath, "utf8"));

    const columns = mapColumns(savedRows);
    const reEnrichedRows = enrichRows(savedRows, columns);
    const { validatedRows, reportLines } = validateRows(reEnrichedRows, columns);

    const rowsWithDigikeyColumns = validatedRows.map((row) => ({
      ...row,
      "DigiKey Photo": row.__digikey?.photoUrl || "",
      "DigiKey Description": row.__digikey?.description || "",
      "DigiKey Package": row.__digikey?.packageType || "",
      "DigiKey Mounting": row.__digikey?.mountingType || "",
      "DigiKey Manufacturer": row.__digikey?.manufacturer || "",
      "DigiKey Part Number": row.__digikey?.digikeyPartNumber || "",
      "DigiKey MPN": row.__digikey?.manufacturerPartNumber || "",
      "DigiKey URL": row.__digikey?.productUrl || "",
    }));

    const originalColumns =
      rowsWithDigikeyColumns.length > 0
        ? Object.keys(rowsWithDigikeyColumns[0]).filter((column) => !column.startsWith("__"))
        : [];

    const priorityColumns = [
  columns.line || "Line",
  columns.quantity,
  columns.mpn,
  columns.designator,
  columns.description,
  "Part Class",
  "Classification Reason",
  "No of Leads",
  "Install",
  "Purchase",
  "DigiKey Photo",
  "DigiKey Description",
  "DigiKey Package",
  "DigiKey Mounting",
  "DigiKey Manufacturer",
  "DigiKey Part Number",
  "DigiKey MPN",
  "DigiKey URL"
].filter(Boolean);

    const remainingColumns = originalColumns.filter(
      (column) => !priorityColumns.includes(column)
    );

    const tableColumns = [
      ...priorityColumns,
      "Validation Notes",
      ...remainingColumns.filter((column) => column !== "Validation Notes")
    ];

    return res.render("review", {
      fileName: "Saved Review",
      rows: rowsWithDigikeyColumns,
      columns,
      partClasses,
      tableColumns,
      reportLines
    });
  } catch (error) {
    console.error("Error loading saved review:", error);
    return res.status(500).send("Error loading saved review");
  }
});

app.get("/download-excel", (req, res) => {
  try {
    const savedRowsPath = path.join(__dirname, "temp", "savedRows.json");

    if (!fs.existsSync(savedRowsPath)) {
      return res.send("No saved review data found");
    }

    const savedRows = JSON.parse(fs.readFileSync(savedRowsPath, "utf-8"));

    const worksheet = XLSX.utils.json_to_sheet(savedRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "BOM Review");

    const outputPath = path.join(__dirname, "temp", "bom-review.xlsx");
    XLSX.writeFile(workbook, outputPath);

    res.download(outputPath, "bom-review.xlsx");
  } catch (error) {
    console.error(error);
    res.send("Error generating Excel file");
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

app.post("/enrich-digikey", async (req, res) => {
  try {
    const startTime = Date.now()
    console.log("=== DigiKey enrichment START ===", new Date().toLocaleTimeString())

    const savedRowsPath = path.join(__dirname, "temp", "savedRows.json")

    if (!fs.existsSync(savedRowsPath)) {
      return res.status(400).send("No saved review data found.")
    }

    const rows = JSON.parse(fs.readFileSync(savedRowsPath, "utf8"))

    function shouldProcessWithDigikey(row) {
      const mpn = String(row["MPN"] || "").trim()
      const partClass = String(row["Part Class"] || "").trim()
      const normalizedMpn = mpn.toLowerCase()

      if (!mpn) return false

      if (
        partClass === "Other DO NOT PLACE" ||
        partClass === "PCB PCB" ||
        partClass === "Stencil Stencil" ||
        partClass === "Label Label" ||
        partClass === "Assembly Top-level" ||
        partClass === "Assembly Sub-eve" ||
        normalizedMpn === "pcb" ||
        normalizedMpn === "top-stencil" ||
        normalizedMpn === "bottom-stencil" ||
        normalizedMpn === "solder paste" ||
        normalizedMpn === "solder-wire" ||
        normalizedMpn === "esd-bag" ||
        normalizedMpn === "boxes"
      ) {
        return false
      }

      if (row.__digikey) {
        return false
      }

      return true
    }

    const totalRows = rows.length
    let processedCount = 0

    const BATCH_SIZE = 10

    // 🔴 cortar cuando llega al batch
    for (const row of rows) {
      if (processedCount >= BATCH_SIZE) {
        break
      }

      const mpn = String(row["MPN"] || "").trim()

      if (!shouldProcessWithDigikey(row)) {
        continue
      }

      try {
        processedCount += 1
        console.log(
          `[DigiKey] Processing row ${row["Line"] || "?"} | ${processedCount}/${totalRows} | MPN: ${mpn}`
        )

        const digikeyData = await lookupProductByMpn(mpn)

        if (digikeyData) {
          row.__digikey = digikeyData
        } else {
          row.__digikey = {
            noMatch: true,
            message: "No DigiKey match found"
          }
        }
      } catch (err) {
        row.__digikey = {
          error: true,
          message: err.message,
        }
      }
    }

    const remainingCount = rows.filter(shouldProcessWithDigikey).length
    const done = remainingCount === 0

    fs.writeFileSync(savedRowsPath, JSON.stringify(rows, null, 2))

    const columns = mapColumns(rows)
    const reEnrichedRows = enrichRows(rows, columns)
    const { validatedRows, reportLines } = validateRows(reEnrichedRows, columns)

    const rowsWithDigikeyColumns = validatedRows.map((row) => ({
      ...row,
      "DigiKey Photo": row.__digikey?.photoUrl || "",
      "DigiKey Description": row.__digikey?.description || "",
      "DigiKey Package": row.__digikey?.packageType || "",
      "DigiKey Mounting": row.__digikey?.mountingType || "",
      "DigiKey Manufacturer": row.__digikey?.manufacturer || "",
      "DigiKey Part Number": row.__digikey?.digikeyPartNumber || "",
      "DigiKey MPN": row.__digikey?.manufacturerPartNumber || "",
      "DigiKey URL": row.__digikey?.productUrl || "",
    }))

    const originalColumns =
      rowsWithDigikeyColumns.length > 0
        ? Object.keys(rowsWithDigikeyColumns[0]).filter((column) => !column.startsWith("__"))
        : []

    const priorityColumns = [
  columns.line || "Line",
  columns.quantity,
  columns.mpn,
  columns.designator,
  columns.description,
  "Part Class",
  "Classification Reason",
  "No of Leads",
  "Install",
  "Purchase",
  "DigiKey Photo",
  "DigiKey Description",
  "DigiKey Package",
  "DigiKey Mounting",
  "DigiKey Manufacturer",
  "DigiKey Part Number",
  "DigiKey MPN",
  "DigiKey URL"
].filter(Boolean);

    const remainingColumns = originalColumns.filter(
      (column) => !priorityColumns.includes(column)
    )

    const tableColumns = [
      ...priorityColumns,
      "Validation Notes",
      ...remainingColumns.filter((column) => column !== "Validation Notes")
    ]

    const endTime = Date.now()
    const durationSeconds = ((endTime - startTime) / 1000).toFixed(2)

    console.log("=== DigiKey enrichment END ===", new Date().toLocaleTimeString())
    console.log(`Total time: ${durationSeconds} seconds`)

    if (req.headers.accept && req.headers.accept.includes("application/json")) {
      return res.json({
        success: true,
        done,
        processedInBatch: processedCount,
        remainingCount
      })
    }

    return res.render("review", {
      fileName: "Saved Review",
      rows: rowsWithDigikeyColumns,
      columns,
      partClasses,
      tableColumns,
      reportLines
    })
  } catch (error) {
    console.error("DigiKey error:", error)
    return res.status(500).send("Error enriching with DigiKey")
  }
})

app.post("/export-excel", (req, res) => {
  try {
    const filePath = path.join(__dirname, "temp", "savedRows.json");

    if (!fs.existsSync(filePath)) {
      return res.send("No data available to export.");
    }

    const rows = JSON.parse(fs.readFileSync(filePath, "utf-8"));

    const exportRows = rows.map((row) => ({
      ...row,
      "DigiKey Photo": row.__digikey?.photoUrl || "",
      "DigiKey Description": row.__digikey?.description || "",
      "DigiKey Package": row.__digikey?.packageType || "",
      "DigiKey Mounting": row.__digikey?.mountingType || "",
      "DigiKey Manufacturer": row.__digikey?.manufacturer || "",
      "DigiKey Part Number": row.__digikey?.digikeyPartNumber || "",
      "DigiKey MPN": row.__digikey?.manufacturerPartNumber || "",
      "DigiKey URL": row.__digikey?.productUrl || "",
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, "BOM");

    const fileName = "BOM_Reviewed.xlsx";

    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

    res.setHeader("Content-Disposition", `attachment; filename=${fileName}`);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

    res.send(buffer);
  } catch (error) {
    console.error(error);
    res.send("Error exporting file");
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});