import test from "node:test";
import assert from "node:assert/strict";
import {
  assertValidTransition,
  canTransitionContentStatus,
  generateImportTemplateXlsx,
  IMPORT_TEMPLATE_CSV,
  parseImportFile,
} from "./curriculum-admin.mjs";

test("content versioning enforces Draft -> Review -> Approved -> Published -> Archived", () => {
  assert.equal(canTransitionContentStatus("DRAFT", "REVIEW"), true);
  assert.equal(canTransitionContentStatus("REVIEW", "APPROVED"), true);
  assert.equal(canTransitionContentStatus("APPROVED", "PUBLISHED"), true);
  assert.equal(canTransitionContentStatus("PUBLISHED", "ARCHIVED"), true);
  assert.equal(canTransitionContentStatus("ARCHIVED", "DRAFT"), true);

  assert.equal(canTransitionContentStatus("DRAFT", "PUBLISHED"), false);
  assert.throws(() => assertValidTransition("DRAFT", "PUBLISHED"), /Invalid status transition/);
});

test("CSV bulk import preserves Malayalam Unicode and flags duplicates and invalid rows", async () => {
  const csv = [
    IMPORT_TEMPLATE_CSV,
    'will,1,he,come,affirmative,1,Affirmative,"അവൻ വരും","He will come.",,,1,',
    'will,1,he,come,negative,2,Negative,"","He will not come.",,,1,',
  ].join("\n");

  const parsed = await parseImportFile({
    filename: "will.csv",
    buffer: Buffer.from(csv, "utf8"),
  });

  assert.equal(parsed.fileType, "CSV");
  assert.equal(parsed.totalRows, 3);
  assert.equal(parsed.validCount, 1);
  assert.equal(parsed.errorCount, 2);
  assert.equal(parsed.validRows[0].prompt, "അവൻ വരും");
  assert.match(parsed.errors[0].messages[0], /Duplicate exercise key/);
  assert.match(parsed.errors[1].messages[0], /prompt:/);
});

test("XLSX template round-trips through parseImportFile with Malayalam Unicode", async () => {
  const buffer = await generateImportTemplateXlsx();
  const parsed = await parseImportFile({
    filename: "template.xlsx",
    buffer,
  });

  assert.equal(parsed.fileType, "XLSX");
  assert.equal(parsed.validCount, 1);
  assert.equal(parsed.errorCount, 0);
  assert.equal(parsed.validRows[0].prompt, "അവൻ വരും");
});
