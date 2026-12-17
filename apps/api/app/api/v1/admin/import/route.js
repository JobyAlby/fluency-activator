import { requireApiAccess, jsonError, jsonOk } from "../../../../../lib/auth-guard.mjs";
import { recordAuditLog } from "../../../../../lib/audit.mjs";
import { MAX_IMPORT_BYTES, parseImportFile } from "../../../../../lib/curriculum-admin.mjs";
import { db } from "../../../../../lib/db.mjs";

export const runtime = "nodejs";

async function loadExistingKeys() {
  const existing = await db.exercise.findMany({
    select: {
      code: true,
      combination: {
        select: {
          level: true,
          fluencyBox: { select: { code: true } },
          subject: { select: { code: true } },
          verb: { select: { baseForm: true } },
        },
      },
    },
  });

  const keys = new Set();
  for (const item of existing) {
    const boxCode = item.combination.fluencyBox.code;
    const level = item.combination.level;
    const subjectCode = item.combination.subject?.code || "";
    const verbBase = item.combination.verb?.baseForm || "";
    keys.add(`${boxCode}::${level}::${subjectCode}::${verbBase}::${item.code}`.toLowerCase());
  }
  return keys;
}

export async function POST(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError(400, "INVALID_FORM", "Upload the file using multipart/form-data.");
  }

  const file = formData.get("file");
  const mode = formData.get("mode") === "commit" ? "commit" : "preview";

  if (!file || typeof file === "string") {
    return jsonError(400, "MISSING_FILE", "Select a .csv or .xlsx file to import.");
  }
  if (file.size > MAX_IMPORT_BYTES) {
    return jsonError(413, "FILE_TOO_LARGE", "Uploaded file exceeds the 5 MB limit.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const existingKeys = await loadExistingKeys();

  let parsed;
  try {
    parsed = await parseImportFile({ filename: file.name, buffer, existingKeys });
  } catch (err) {
    return jsonError(400, "INVALID_IMPORT_FILE", err.message);
  }

  if (mode === "preview") {
    return jsonOk({
      mode: "preview",
      filename: file.name,
      ...parsed,
    });
  }

  if (parsed.validCount === 0) {
    return jsonError(400, "NO_VALID_ROWS", "No valid new rows are available to import.");
  }

  const [boxes, subjects, verbs] = await Promise.all([
    db.fluencyBox.findMany({ select: { id: true, code: true } }),
    db.subject.findMany({ select: { id: true, code: true } }),
    db.verb.findMany({ select: { id: true, baseForm: true } }),
  ]);

  const boxByCode = new Map(boxes.map((b) => [b.code.toLowerCase(), b]));
  const subjectByCode = new Map(subjects.map((s) => [s.code.toLowerCase(), s]));
  const verbByBase = new Map(verbs.map((v) => [v.baseForm.toLowerCase(), v]));

  const commitErrors = [...parsed.errors];
  const readyRows = [];

  for (const row of parsed.validRows) {
    const box = boxByCode.get(row.boxCode.toLowerCase());
    const subject = subjectByCode.get(row.subjectCode.toLowerCase());
    const verb = verbByBase.get(row.verbBaseForm.toLowerCase());

    const rowErrors = [];
    if (!box) rowErrors.push(`Unknown boxCode "${row.boxCode}". Create the Fluency Box first.`);
    if (!subject) rowErrors.push(`Unknown subjectCode "${row.subjectCode}". Create the Subject first.`);
    if (!verb) rowErrors.push(`Unknown verbBaseForm "${row.verbBaseForm}". Create the Verb first.`);

    if (rowErrors.length > 0) {
      commitErrors.push({ rowNumber: row.rowNumber, messages: rowErrors });
    } else {
      readyRows.push({ row, box, subject, verb });
    }
  }

  if (readyRows.length === 0) {
    return jsonError(400, "REFERENCE_ERRORS", "All rows failed reference checks.", );
  }

  const batch = await db.$transaction(async (tx) => {
    const createdBatch = await tx.importBatch.create({
      data: {
        filename: file.name,
        fileType: parsed.fileType,
        status: "DRAFT_IMPORTED",
        totalRows: parsed.totalRows,
        validRows: readyRows.length,
        errorRows: commitErrors.length,
        errors: commitErrors,
        createdById: access.user.id,
      },
    });

    for (const { row, box, subject, verb } of readyRows) {
      let combination = await tx.boxCombination.findFirst({
        where: { fluencyBoxId: box.id, level: row.level, subjectId: subject.id, verbId: verb.id },
      });
      if (!combination) {
        combination = await tx.boxCombination.create({
          data: {
            fluencyBoxId: box.id,
            level: row.level,
            subjectId: subject.id,
            verbId: verb.id,
            title: `${box.code.toUpperCase()} L${row.level} — ${subject.code.toUpperCase()} + ${verb.baseForm.toUpperCase()}`,
          },
        });
      }

      const exercise = await tx.exercise.create({
        data: {
          combinationId: combination.id,
          code: row.code.toLowerCase(),
          position: row.position,
          status: "DRAFT",
          importBatchId: createdBatch.id,
        },
      });

      const revision = await tx.exerciseRevision.create({
        data: {
          exerciseId: exercise.id,
          version: 1,
          label: row.label,
          prompt: row.prompt,
          answer: row.answer,
          acceptedAnswers: row.acceptedAnswers,
          recognitionAliases: row.recognitionAliases,
          difficulty: row.difficulty,
          audioUrl: row.audioUrl || null,
          status: "DRAFT",
          changeNote: `Draft imported from ${file.name}`,
          createdById: access.user.id,
        },
      });

      await tx.exercise.update({
        where: { id: exercise.id },
        data: { currentRevisionId: revision.id },
      });
    }

    return createdBatch;
  });

  await recordAuditLog({
    actorId: access.user.id,
    action: "BULK_IMPORT_DRAFT_COMMITTED",
    targetType: "ImportBatch",
    targetId: batch.id,
    details: {
      filename: file.name,
      importedDrafts: readyRows.length,
      errorRows: commitErrors.length,
    },
  });

  return jsonOk({
    mode: "commit",
    batch,
    importedCount: readyRows.length,
    errors: commitErrors,
  }, 201);
}
