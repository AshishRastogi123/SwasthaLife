const test = require("node:test");
const assert = require("node:assert/strict");

process.env.NODE_ENV = "test";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.phase1.test";
process.env.SUPABASE_URL = "https://supabase.phase1.test";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "phase1-anon-key";
process.env.SUPABASE_ANON_KEY = "phase1-anon-key";
process.env.SUPABASE_SERVICE_ROLE_KEY = "phase1-service-role-key";
process.env.SUPABASE_DOCTOR_VERIFICATION_BUCKET = "doctor-verification-documents";

const { supabase, supabaseAdmin, assertSupabaseConfig, doctorVerificationBucket } = require("../config/supabase");
const { hasRole, requireRole } = require("../middleware/requireRole");

const createMockResponse = () => ({
  statusCode: 200,
  payload: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.payload = payload;
    return this;
  },
});

test("Supabase clients are initialized for backend use", () => {
  assert.ok(supabase);
  assert.ok(supabaseAdmin);
  assert.equal(doctorVerificationBucket, "doctor-verification-documents");
  assert.deepEqual(assertSupabaseConfig(), {
    supabaseUrl: "https://supabase.phase1.test",
    supabaseAnonKey: "phase1-anon-key",
    supabaseServiceRoleKey: "phase1-service-role-key",
    doctorVerificationBucket: "doctor-verification-documents",
  });
});

test("Role guard accepts explicit role names and blocks unauthorized access", () => {
  assert.equal(hasRole({ role: "ADMIN" }, "ADMIN"), true);
  assert.equal(hasRole({ role: "STUDENT" }, "ADMIN"), false);

  let nextCalled = false;
  const req = { user: { id: "user-1", role: "STUDENT" } };
  const res = createMockResponse();

  requireRole("ADMIN")(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.deepEqual(res.payload, { message: "You do not have permission to perform this action." });
});
