import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAccess } from "./auth-guard.mjs";

test("rejects unauthenticated requests with 401", async () => {
  const result = evaluateAccess(null, { requireEnrollment: true });
  assert.equal(result.ok, false);
  assert.equal(result.response.status, 401);
  const body = await result.response.json();
  assert.equal(body.error.code, "UNAUTHORIZED");
});

test("rejects suspended users with 403", async () => {
  const result = evaluateAccess({
    session: { id: "s1" },
    user: { id: "u1", role: "STUDENT", status: "SUSPENDED" },
    hasActiveEnrollment: true,
  });
  assert.equal(result.ok, false);
  assert.equal(result.response.status, 403);
  const body = await result.response.json();
  assert.equal(body.error.code, "ACCOUNT_SUSPENDED");
});

test("rejects students on admin-only routes", async () => {
  const result = evaluateAccess(
    {
      session: { id: "s1" },
      user: { id: "u1", role: "STUDENT", status: "ACTIVE" },
      hasActiveEnrollment: true,
    },
    { requireRole: "ADMIN" },
  );
  assert.equal(result.ok, false);
  assert.equal(result.response.status, 403);
  const body = await result.response.json();
  assert.equal(body.error.code, "FORBIDDEN");
});

test("separates registration from course access for unenrolled students", async () => {
  const result = evaluateAccess(
    {
      session: { id: "s1" },
      user: { id: "u1", role: "STUDENT", status: "ACTIVE" },
      hasActiveEnrollment: false,
    },
    { requireEnrollment: true },
  );
  assert.equal(result.ok, false);
  assert.equal(result.response.status, 403);
  const body = await result.response.json();
  assert.equal(body.error.code, "ENROLLMENT_REQUIRED");
});

test("allows enrolled students and admins", () => {
  const studentResult = evaluateAccess(
    {
      session: { id: "s1" },
      user: { id: "u1", role: "STUDENT", status: "ACTIVE" },
      hasActiveEnrollment: true,
    },
    { requireEnrollment: true },
  );
  assert.equal(studentResult.ok, true);

  const adminResult = evaluateAccess(
    {
      session: { id: "s2" },
      user: { id: "u2", role: "ADMIN", status: "ACTIVE" },
      hasActiveEnrollment: false,
    },
    { requireRole: "ADMIN", requireEnrollment: true },
  );
  assert.equal(adminResult.ok, true);
});
