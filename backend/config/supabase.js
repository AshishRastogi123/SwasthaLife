const { createClient } = require("@supabase/supabase-js");

const getEnvValue = (...keys) => keys.find((key) => typeof process.env[key] === "string" && process.env[key].trim().length > 0);

const supabaseUrl = getEnvValue("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL") || "https://example.supabase.co";
const supabaseAnonKey = getEnvValue("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY") || "public-anon-key";
const supabaseServiceRoleKey = getEnvValue("SUPABASE_SERVICE_ROLE_KEY") || "service-role-placeholder";
const doctorVerificationBucket = process.env.SUPABASE_DOCTOR_VERIFICATION_BUCKET || "doctor-verification-documents";

const assertSupabaseConfig = () => {
  const missing = [];
  if (!getEnvValue("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL")) missing.push("SUPABASE_URL");
  if (!getEnvValue("SUPABASE_SERVICE_ROLE_KEY")) missing.push("SUPABASE_SERVICE_ROLE_KEY");

  if (missing.length > 0 && process.env.NODE_ENV !== "test") {
    throw new Error(`Missing Supabase environment variables: ${missing.join(", ")}. Update backend/.env from backend/.env.example.`);
  }

  return { supabaseUrl, supabaseAnonKey, supabaseServiceRoleKey, doctorVerificationBucket };
};

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
  global: {
    headers: {
      "x-application-name": "swasthalife",
    },
  },
});

module.exports = {
  supabase,
  supabaseAdmin,
  supabaseUrl,
  supabaseAnonKey,
  supabaseServiceRoleKey,
  doctorVerificationBucket,
  assertSupabaseConfig,
};
