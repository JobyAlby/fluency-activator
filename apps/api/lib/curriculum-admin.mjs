import ExcelJS from "exceljs";
import { z } from "zod";

export const CONTENT_STATUSES = ["DRAFT", "REVIEW", "APPROVED", "PUBLISHED", "ARCHIVED"];

const ALLOWED_TRANSITIONS = {
  DRAFT: new Set(["REVIEW", "ARCHIVED"]),
  REVIEW: new Set(["DRAFT", "APPROVED", "ARCHIVED"]),
  APPROVED: new Set(["DRAFT", "REVIEW", "PUBLISHED", "ARCHIVED"]),
  PUBLISHED: new Set(["ARCHIVED"]),
  ARCHIVED: new Set(["DRAFT"]),
};

export function canTransitionContentStatus(fromStatus, toStatus) {
  if (fromStatus === toStatus) return false;
  return Boolean(ALLOWED_TRANSITIONS[fromStatus]?.has(toStatus));
}

export function assertValidTransition(fromStatus, toStatus) {
  if (!canTransitionContentStatus(fromStatus, toStatus)) {
    throw new Error(`Invalid status transition from ${fromStatus} to ${toStatus}.`);
  }
}

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export const importRowSchema = z.object({
  boxCode: z.string().trim().min(1).max(64),
  level: z.coerce.number().int().min(1).max(6),
  subjectCode: z.string().trim().min(1).max(64),
  verbBaseForm: z.string().trim().min(1).max(64),
  code: z.string().trim().min(1).max(64).regex(/^[a-z0-9_-]+$/i, "Code must be alphanumeric with - or _"),
  position: z.coerce.number().int().min(1).max(500),
  label: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(1).max(500),
  answer: z.string().trim().min(1).max(300),
  acceptedAnswers: z.array(z.string().trim().min(1).max(300)).default([]),
  recognitionAliases: z.array(z.string().trim().min(1).max(300)).default([]),
  difficulty: z.coerce.number().int().min(1).max(5).default(1),
  audioUrl: z.string().trim().max(2048).optional().nullable(),
});

export const IMPORT_COLUMNS = [
  "boxCode",
  "level",
  "subjectCode",
  "verbBaseForm",
  "code",
  "position",
  "label",
  "prompt",
  "answer",
  "acceptedAnswers",
  "recognitionAliases",
  "difficulty",
  "audioUrl",
];

function splitListCell(value) {
  if (value === null || value === undefined) return [];
  const raw = String(value).trim();
  if (!raw) return [];
  return raw
    .split(/[|;]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function cellText(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object" && "text" in value) return String(value.text ?? "").trim();
  if (typeof value === "object" && "richText" in value && Array.isArray(value.richText)) {
    return value.richText.map((part) => part.text ?? "").join("").trim();
  }
  return String(value).trim();
}

function parseCsvLine(line) {
  const fields = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

function rowsFromCsvText(text) {
  const clean = text.replace(/^\uFEFF/, "");
  const lines = clean.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) {
    throw new Error("CSV file must include a header row and at least one data row.");
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  const rows = [];
  for (let i = 1; i < lines.length; i += 1) {
    const values = parseCsvLine(lines[i]);
    const record = {};
    headers.forEach((header, idx) => {
      if (header) record[header] = values[idx] ?? "";
    });
    rows.push({ rowNumber: i + 1, record });
  }
  return rows;
}

async function rowsFromXlsxBuffer(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount < 2) {
    throw new Error("Excel workbook must contain a worksheet with a header row and at least one data row.");
  }

  const headerRow = sheet.getRow(1);
  const headers = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = cellText(cell.value);
  });

  const rows = [];
  for (let rowIndex = 2; rowIndex <= sheet.rowCount; rowIndex += 1) {
    const row = sheet.getRow(rowIndex);
    const record = {};
    let hasAnyValue = false;
    headers.forEach((header, colNumber) => {
      if (!header) return;
      const val = cellText(row.getCell(colNumber).value);
      if (val) hasAnyValue = true;
      record[header] = val;
    });
    if (hasAnyValue) {
      rows.push({ rowNumber: rowIndex, record });
    }
  }
  return rows;
}

export async function parseImportFile({ filename, buffer, existingKeys = new Set() }) {
  if (!buffer || buffer.byteLength === 0) {
    throw new Error("Uploaded file is empty.");
  }
  if (buffer.byteLength > MAX_IMPORT_BYTES) {
    throw new Error("Uploaded file exceeds the 5 MB limit.");
  }

  const lower = String(filename || "").toLowerCase();
  let rawRows;
  let fileType;
  if (lower.endsWith(".csv")) {
    fileType = "CSV";
    rawRows = rowsFromCsvText(Buffer.from(buffer).toString("utf8"));
  } else if (lower.endsWith(".xlsx")) {
    fileType = "XLSX";
    rawRows = await rowsFromXlsxBuffer(buffer);
  } else {
    throw new Error("Only .csv and .xlsx files are supported.");
  }

  const seenKeys = new Set();
  const validRows = [];
  const errors = [];

  for (const { rowNumber, record } of rawRows) {
    const parsed = importRowSchema.safeParse({
      ...record,
      acceptedAnswers: splitListCell(record.acceptedAnswers),
      recognitionAliases: splitListCell(record.recognitionAliases),
      audioUrl: record.audioUrl ? String(record.audioUrl).trim() : null,
    });

    if (!parsed.success) {
      errors.push({
        rowNumber,
        messages: parsed.error.issues.map((issue) => `${issue.path.join(".") || "row"}: ${issue.message}`),
      });
      continue;
    }

    const row = parsed.data;
    const key = `${row.boxCode}::${row.level}::${row.subjectCode}::${row.verbBaseForm}::${row.code}`.toLowerCase();
    if (seenKeys.has(key)) {
      errors.push({
        rowNumber,
        messages: [`Duplicate exercise key in file (${row.boxCode} L${row.level} ${row.subjectCode}+${row.verbBaseForm} ${row.code}).`],
      });
      continue;
    }
    if (existingKeys.has(key)) {
      errors.push({
        rowNumber,
        messages: [`Exercise already exists in curriculum (${row.boxCode} L${row.level} ${row.subjectCode}+${row.verbBaseForm} ${row.code}).`],
      });
      continue;
    }

    seenKeys.add(key);
    validRows.push({ rowNumber, ...row });
  }

  return {
    fileType,
    totalRows: rawRows.length,
    validCount: validRows.length,
    errorCount: errors.length,
    validRows,
    errors,
  };
}

export const IMPORT_TEMPLATE_CSV = [
  IMPORT_COLUMNS.join(","),
  'will,1,he,come,affirmative,1,Affirmative,"അവൻ വരും","He will come.","He\'ll come.",he will come,1,/audio/will-he-come-affirmative.mp3',
].join("\r\n");

export async function generateImportTemplateXlsx() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Exercises");
  sheet.addRow(IMPORT_COLUMNS);
  sheet.addRow([
    "will",
    1,
    "he",
    "come",
    "affirmative",
    1,
    "Affirmative",
    "അവൻ വരും",
    "He will come.",
    "He'll come.",
    "he will come",
    1,
    "/audio/will-he-come-affirmative.mp3",
  ]);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
