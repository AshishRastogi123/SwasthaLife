const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { EventEmitter } = require("node:events");
const fs = require("node:fs/promises");
const http = require("node:http");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");

process.env.JWT_SECRET = "integration-test-secret-only";
process.env.NODE_ENV = "test";
process.env.SUPABASE_URL = "https://supabase.integration.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "integration-test-service-role-key";
process.env.SUPABASE_DOCTOR_VERIFICATION_BUCKET = "doctor-verification-documents";
process.env.GOOGLE_CLIENT_ID = "integration-google-client-id";
process.env.GOOGLE_CLIENT_SECRET = "integration-google-client-secret";
process.env.GOOGLE_REDIRECT_URI = "http://127.0.0.1:3000/api/auth/google/callback";
process.env.FRONTEND_URL = "http://localhost:5173";
process.env.BREVO_API_KEY = "integration-brevo-api-key";
process.env.BREVO_SENDER_EMAIL = "swasthalife@example.test";
process.env.BREVO_SENDER_NAME = "SwasthaLife Test";

const originalHttpRequest = http.request;
const originalFetch = global.fetch;
const supabaseRequests = [];
const brevoRequests = [];
global.fetch = async (input, options = {}) => {
  const url = typeof input === "string" ? input : input.url;
  if (url === "https://api.brevo.com/v3/smtp/email") {
    brevoRequests.push({ url, options, body: JSON.parse(options.body) });
    return new Response(null, { status: 201 });
  }
  if (url.startsWith(process.env.SUPABASE_URL)) {
    supabaseRequests.push({ url, options });
    if (url.includes("/sign/")) {
      return new Response(JSON.stringify({ signedURL: "/object/sign/doctor-verification-documents/test?token=short-lived" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ Key: "doctor-verification-documents/test" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  return originalFetch(input, options);
};
let heartPredictionRequest;
http.request = function mockPredictionService(options, callback) {
  if (
    options.hostname === "localhost" &&
    options.port === 8000 &&
    (options.path.startsWith("/predict") || options.path === "/heart/predict")
  ) {
    const request = new EventEmitter();
    let requestBody = "";
    request.write = (chunk) => {
      requestBody += chunk;
      return true;
    };
    request.end = () => {
      const response = new EventEmitter();
      response.statusCode = 200;
      process.nextTick(() => {
        callback(response);
        const body = options.path === "/heart/predict"
          ? {
            prediction: 1,
            prediction_label: "Heart disease class",
            has_heart_disease: true,
            positive_class_probability: 0.75,
            confidence: 0.75,
            model: "heart_disease_model",
            disclaimer: "Informational model result only.",
          }
          : { predicted_disease: "Test assessment result", confidence: 0.75 };
        if (options.path === "/heart/predict") {
          heartPredictionRequest = { options, body: JSON.parse(requestBody) };
        }
        response.emit("data", JSON.stringify(body));
        response.emit("end");
      });
    };
    request.destroy = (error) => process.nextTick(() => request.emit("error", error));
    return request;
  }
  return originalHttpRequest.apply(this, arguments);
};

const app = require("../app");
const User = require("../models/User");
const EmailOtp = require("../models/EmailOtp");
const Doctor = require("../models/Doctor");
const Department = require("../models/Department");
const Appointment = require("../models/Appointment");
const Prediction = require("../models/Prediction");
const EmergencyRequest = require("../models/EmergencyRequest");
const Notification = require("../models/Notification");
const AuditLog = require("../models/AuditLog");
const HealthConsent = require("../models/HealthConsent");
const HealthArticle = require("../models/HealthArticle");
const { HEALTH_CONSENT_VERSION } = require("../config/healthConsent");

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const futureDate = (daysFromNow) => {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return date.toISOString().slice(0, 10);
};

const getFreePort = async () => new Promise((resolve, reject) => {
  const server = net.createServer();
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => {
    const { port } = server.address();
    server.close((error) => error ? reject(error) : resolve(port));
  });
});

const closeServer = async (server) => new Promise((resolve, reject) => {
  server.close((error) => error ? reject(error) : resolve());
});

let mongoProcess;
let mongoDirectory;
let mongoOutput = "";
let httpServer;
let baseUrl;
let fixtures;

before(async () => {
  mongoDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "swasthalife-integration-"));
  const mongoPort = await getFreePort();
  mongoProcess = spawn("mongod", [
    "--bind_ip", "127.0.0.1",
    "--port", String(mongoPort),
    "--dbpath", mongoDirectory,
    "--quiet",
  ], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  mongoProcess.stdout.on("data", (chunk) => { mongoOutput += chunk.toString(); });
  mongoProcess.stderr.on("data", (chunk) => { mongoOutput += chunk.toString(); });

  const mongoUri = `mongodb://127.0.0.1:${mongoPort}/swasthalife_integration?directConnection=true`;
  let connected = false;
  for (let attempt = 0; attempt < 30 && !connected; attempt += 1) {
    if (mongoProcess.exitCode !== null) {
      throw new Error(`mongod exited before test startup:\n${mongoOutput}`);
    }
    try {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 750 });
      connected = true;
    } catch (error) {
      await mongoose.disconnect();
      if (attempt === 29) throw new Error(`Could not connect to test mongod: ${error.message}\n${mongoOutput}`);
      await sleep(250);
    }
  }

  httpServer = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    httpServer.once("listening", resolve);
    httpServer.once("error", reject);
  });
  baseUrl = `http://127.0.0.1:${httpServer.address().port}`;

  const passwordHash = await bcrypt.hash("correct horse battery staple", 4);
  const [patient, otherPatient, doctorUser, unrelatedDoctorUser, admin, newDoctorUser] = await User.create([
    { name: "Patient One", email: "patient.one@example.test", password: passwordHash, role: "PATIENT" },
    { name: "Patient Two", email: "patient.two@example.test", password: passwordHash, role: "PATIENT" },
    { name: "Assigned Doctor", email: "doctor.one@example.test", password: passwordHash, role: "DOCTOR", doctorVerification: { status: "APPROVED" } },
    { name: "Other Doctor", email: "doctor.two@example.test", password: passwordHash, role: "DOCTOR", doctorVerification: { status: "APPROVED" } },
    { name: "Admin User", email: "admin@example.test", password: passwordHash, role: "ADMIN" },
    { name: "New Doctor Candidate", email: "doctor.new@example.test", password: passwordHash, role: "PATIENT" },
  ]);
  const department = await Department.create({ name: "Integration Medicine" });
  const [doctor, unrelatedDoctor] = await Doctor.create([
    {
      userId: doctorUser._id,
      departmentId: department._id,
      licenseNumber: "TEST-LICENSE-001",
      qualifications: ["MBBS"],
      availableSlots: ["09:00", "10:00", "11:00", "12:00"],
    },
    {
      userId: unrelatedDoctorUser._id,
      departmentId: department._id,
      licenseNumber: "TEST-LICENSE-002",
      availableSlots: ["09:00", "10:00"],
    },
  ]);
  await HealthConsent.create([
    { userId: patient._id, consentStatus: true, consentTimestamp: new Date(), consentVersion: HEALTH_CONSENT_VERSION },
    { userId: otherPatient._id, consentStatus: true, consentTimestamp: new Date(), consentVersion: HEALTH_CONSENT_VERSION },
  ]);
  fixtures = { patient, otherPatient, doctorUser, unrelatedDoctorUser, admin, newDoctorUser, department, doctor, unrelatedDoctor };
});

after(async () => {
  http.request = originalHttpRequest;
  global.fetch = originalFetch;
  if (httpServer?.listening) await closeServer(httpServer);
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  if (mongoProcess && mongoProcess.exitCode === null) {
    const exited = new Promise((resolve) => mongoProcess.once("exit", resolve));
    mongoProcess.kill();
    await Promise.race([exited, sleep(5000)]);
  }
  if (mongoDirectory) await fs.rm(mongoDirectory, { recursive: true, force: true });
});

const request = async (method, route, token, body) => {
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      ...(body === undefined || isFormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: isFormData ? body : JSON.stringify(body) }),
  });
  const text = await response.text();
  return {
    status: response.status,
    headers: response.headers,
    body: text && response.headers.get("content-type")?.includes("application/json") ? JSON.parse(text) : null,
    text,
  };
};

const login = async (email, password = "correct horse battery staple") => {
  const response = await request("POST", "/api/auth/login", null, { email, password });
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return response.body.token;
};

test("backend API integration: auth, patient, doctor, admin, and lifecycles", { timeout: 120_000 }, async (t) => {
  await t.test("public signup defaults to patient and permits doctor profiles but rejects admin", async () => {
    const mismatchedPasswords = await request("POST", "/api/auth/signup", null, {
      name: "Signup Patient",
      email: "mismatched.password@example.test",
      password: "correct horse battery staple",
      confirmPassword: "different password",
    });
    assert.equal(mismatchedPasswords.status, 400);

    const patientSignup = await request("POST", "/api/auth/signup", null, {
      name: "Signup Patient",
      email: "signup.patient@example.test",
      password: "correct horse battery staple",
      profile: { dateOfBirth: "1998-06-15", gender: "Female" },
      healthProfile: {
        heightCm: 165,
        weightKg: 60,
        bloodGroup: "A+",
        bloodPressure: "118/76",
        smokingStatus: "NEVER",
      },
      medicalHistory: { allergies: ["Pollen"] },
    });
    assert.equal(patientSignup.status, 201);
    assert.equal(patientSignup.body.data.verificationEmailSent, true);
    const patientUser = await User.findOne({ email: "signup.patient@example.test" });
    assert.equal(patientUser.role, "PATIENT");
    assert.equal(patientUser.isEmailVerified, false);
    assert.equal(patientUser.profile.gender, "Female");
    assert.equal(patientUser.healthProfile.heightCm, 165);
    assert.deepEqual(patientUser.medicalHistory.allergies, ["Pollen"]);

    const adminSignup = await request("POST", "/api/auth/signup", null, {
      name: "Public Admin",
      email: "public.admin@example.test",
      password: "correct horse battery staple",
      role: "ADMIN",
    });
    assert.equal(adminSignup.status, 400);
    assert.equal(await User.exists({ email: "public.admin@example.test" }), null);

    const doctorRegistration = new FormData();
    doctorRegistration.set("registrationData", JSON.stringify({
      name: "Signup Doctor",
      email: "signup.doctor@example.test",
      password: "correct horse battery staple",
      role: "DOCTOR",
      departmentId: fixtures.department.id,
      licenseNumber: "SIGNUP-LICENSE-001",
      professionalProfile: {
        registrationAuthority: "Integration Council",
      },
    }));
    doctorRegistration.set(
      "verificationDocument",
      new Blob([Buffer.from("%PDF-1.4\nIntegration license")], { type: "application/pdf" }),
      "license.pdf"
    );
    const doctorSignup = await request("POST", "/api/auth/signup", null, doctorRegistration);
    assert.equal(doctorSignup.status, 201, JSON.stringify(doctorSignup.body));
    const doctorUser = await User.findOne({ email: "signup.doctor@example.test" });
    const doctorProfile = await Doctor.findOne({ userId: doctorUser._id });
    assert.equal(doctorUser.role, "DOCTOR");
    assert.equal(doctorUser.isEmailVerified, false);
    assert.equal(doctorUser.doctorVerification.status, "PENDING");
    assert.equal(doctorUser.doctorVerification.document.mimeType, "application/pdf");
    assert.notEqual(doctorUser.password, "correct horse battery staple");
    assert.equal(await bcrypt.compare("correct horse battery staple", doctorUser.password), true);
    assert.equal(doctorSignup.body.data.password, undefined);
    assert.equal(doctorSignup.body.data.doctorVerification, undefined);
    assert.equal(doctorProfile.departmentId.toString(), fixtures.department.id);

    await User.updateOne({ _id: doctorUser._id }, { $set: { isEmailVerified: true } });
    const doctorToken = await login("signup.doctor@example.test");
    const pendingDashboard = await request("GET", "/api/doctors/me/dashboard", doctorToken);
    assert.equal(pendingDashboard.status, 403);

    const invalidDocument = new FormData();
    invalidDocument.set(
      "verificationDocument",
      new Blob(["not a license"], { type: "text/plain" }),
      "license.txt"
    );
    const rejectedUpload = await request("PUT", "/api/doctors/me/verification-document", doctorToken, invalidDocument);
    assert.equal(rejectedUpload.status, 400);

    const adminToken = await login("admin@example.test");
    const pendingReviews = await request("GET", "/api/admin/doctor-verifications", adminToken);
    assert.equal(pendingReviews.status, 200);
    const candidateReview = pendingReviews.body.data.find(({ id }) => id === doctorUser._id.toString());
    assert.ok(candidateReview);
    assert.equal(candidateReview.verification.document.storagePath, undefined);
    assert.ok(candidateReview.verification.document.signedUrl.startsWith("https://supabase.integration.test/"));
    assert.equal(candidateReview.verification.status, "PENDING");
    assert.equal(candidateReview.licenseNumber, "SIGNUP-LICENSE-001");
    assert.equal(candidateReview.department, "Integration Medicine");

    const approved = await request(
      "PATCH",
      `/api/admin/doctor-verifications/${doctorUser._id}`,
      adminToken,
      { action: "approve", reviewNote: "Registration verified" }
    );
    assert.equal(approved.status, 200, JSON.stringify(approved.body));
    assert.equal(approved.body.data.status, "APPROVED");
    assert.equal((await request("GET", "/api/doctors/me/dashboard", doctorToken)).status, 200);
  });

  await t.test("valid login returns a usable token; invalid login is rejected", async () => {
    const originalNodeEnv = process.env.NODE_ENV;
    const originalSameSite = process.env.COOKIE_SAME_SITE;
    let loggedIn;
    let csrf;
    process.env.NODE_ENV = "production";
    delete process.env.COOKIE_SAME_SITE;
    try {
      loggedIn = await request("POST", "/api/auth/login", null, {
        email: fixtures.patient.email,
        password: "correct horse battery staple",
      });
      csrf = await request("GET", "/api/auth/csrf");
    } finally {
      process.env.NODE_ENV = originalNodeEnv;
      if (originalSameSite === undefined) delete process.env.COOKIE_SAME_SITE;
      else process.env.COOKIE_SAME_SITE = originalSameSite;
    }
    assert.equal(loggedIn.status, 200);
    assert.equal(loggedIn.body.user.role, "PATIENT");
    fixtures.patientToken = loggedIn.body.token;

    const authCookie = loggedIn.headers.get("set-cookie");
    assert.match(authCookie, /;\s*SameSite=None/i);
    assert.match(authCookie, /;\s*Secure/i);
    const csrfCookie = csrf.headers.get("set-cookie");
    assert.match(csrfCookie, /;\s*SameSite=None/i);
    assert.match(csrfCookie, /;\s*Secure/i);
    const session = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: authCookie.split(";")[0] },
    });
    assert.equal(session.status, 200);
    assert.equal((await session.json()).data.id, fixtures.patient.id);

    const invalid = await request("POST", "/api/auth/login", null, {
      email: fixtures.patient.email,
      password: "incorrect password",
    });
    assert.equal(invalid.status, 401);
    assert.ok(await AuditLog.exists({ action: "auth.login.failure", actorUserId: fixtures.patient._id }));
  });

  await t.test("Google OIDC validates state and verified email, creates and safely links accounts", async () => {
    const originalGetToken = OAuth2Client.prototype.getToken;
    const originalVerifyIdToken = OAuth2Client.prototype.verifyIdToken;
    let providerIdentity;
    OAuth2Client.prototype.getToken = async ({ code, codeVerifier }) => {
      assert.ok(code);
      assert.match(codeVerifier, /^[A-Za-z0-9_-]{43}$/);
      return { tokens: { id_token: "integration-signed-id-token" } };
    };
    OAuth2Client.prototype.verifyIdToken = async ({ idToken, audience }) => {
      assert.equal(idToken, "integration-signed-id-token");
      assert.equal(audience, process.env.GOOGLE_CLIENT_ID);
      return { getPayload: () => providerIdentity };
    };

    const startGoogleFlow = async () => {
      const response = await fetch(`${baseUrl}/api/auth/google`, { redirect: "manual" });
      assert.equal(response.status, 302);
      const authorizationUrl = new URL(response.headers.get("location"));
      assert.equal(authorizationUrl.origin, "https://accounts.google.com");
      assert.equal(authorizationUrl.searchParams.get("code_challenge_method"), "S256");
      assert.match(authorizationUrl.searchParams.get("scope"), /openid/);
      const cookie = response.headers.get("set-cookie").split(";")[0];
      const [state, nonce, codeVerifier] = decodeURIComponent(cookie.slice(cookie.indexOf("=") + 1)).split(".");
      assert.equal(authorizationUrl.searchParams.get("state"), state);
      assert.equal(authorizationUrl.searchParams.get("nonce"), nonce);
      return { state, nonce, codeVerifier, cookie };
    };

    const finishGoogleFlow = async (flow, code) => fetch(
      `${baseUrl}/api/auth/google/callback?${new URLSearchParams({ state: flow.state, code })}`,
      { headers: { Cookie: flow.cookie }, redirect: "manual" }
    );

    try {
      const invalidStateFlow = await startGoogleFlow();
      const invalidState = await fetch(
        `${baseUrl}/api/auth/google/callback?state=invalid&code=provider-code`,
        { headers: { Cookie: invalidStateFlow.cookie }, redirect: "manual" }
      );
      assert.equal(invalidState.status, 303);
      assert.match(invalidState.headers.get("location"), /google_error=sign_in_failed/);

      const newUserFlow = await startGoogleFlow();
      providerIdentity = {
        sub: "google-sub-new-user",
        email: "google.new@example.test",
        email_verified: true,
        name: "Google New User",
        picture: "https://lh3.googleusercontent.com/profile-photo",
        nonce: newUserFlow.nonce,
      };
      const newUserResponse = await finishGoogleFlow(newUserFlow, "new-user-code");
      assert.equal(newUserResponse.status, 303);
      assert.match(newUserResponse.headers.get("location"), /\/auth\/callback\?google_signup=1$/);
      const newUser = await User.findOne({ email: providerIdentity.email }).select("+googleId");
      assert.ok(newUser);
      assert.equal(newUser.name, "Google New User");
      assert.equal(newUser.googleId, providerIdentity.sub);
      assert.equal(newUser.googleProfile.email, providerIdentity.email);
      assert.equal(newUser.googleProfile.emailVerified, true);
      assert.equal(newUser.googleProfile.picture, providerIdentity.picture);
      assert.equal(newUser.role, "PATIENT");
      assert.equal(newUser.isEmailVerified, true);
      assert.equal(newUser.password, undefined);
      const sessionCookie = newUserResponse.headers.getSetCookie().find((cookie) => cookie.startsWith("token="));
      assert.ok(sessionCookie);
      const authenticated = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: sessionCookie.split(";")[0] },
      });
      assert.equal(authenticated.status, 200);
      assert.equal((await authenticated.json()).data.id, newUser._id.toString());

      const returningUserFlow = await startGoogleFlow();
      providerIdentity = {
        ...providerIdentity,
        nonce: returningUserFlow.nonce,
      };
      const returningUserResponse = await finishGoogleFlow(returningUserFlow, "returning-user-code");
      assert.equal(returningUserResponse.status, 303);
      assert.equal(await User.countDocuments({ email: "google.new@example.test" }), 1);

      const linkedFlow = await startGoogleFlow();
      providerIdentity = {
        sub: "google-sub-existing-user",
        email: fixtures.patient.email,
        email_verified: true,
        name: "Verified Google Name",
        picture: "https://lh3.googleusercontent.com/linked-profile",
        nonce: linkedFlow.nonce,
      };
      const linkedResponse = await finishGoogleFlow(linkedFlow, "existing-user-code");
      assert.equal(linkedResponse.status, 303);
      const linkedUser = await User.findById(fixtures.patient._id).select("+googleId");
      assert.equal(linkedUser.googleId, providerIdentity.sub);
      assert.equal(linkedUser.googleProfile.name, "Verified Google Name");
      assert.equal(linkedUser.role, "PATIENT");
      assert.equal(await bcrypt.compare("correct horse battery staple", linkedUser.password), true);
      await login(fixtures.patient.email);

      const mismatchedNonceFlow = await startGoogleFlow();
      providerIdentity = {
        sub: "google-sub-mismatched-nonce",
        email: "google.bad-nonce@example.test",
        email_verified: true,
        nonce: "not-the-oauth-nonce",
      };
      const mismatchedNonceResponse = await finishGoogleFlow(mismatchedNonceFlow, "bad-nonce-code");
      assert.match(mismatchedNonceResponse.headers.get("location"), /google_error=sign_in_failed/);
      assert.equal(await User.exists({ email: "google.bad-nonce@example.test" }), null);

      const unverifiedFlow = await startGoogleFlow();
      providerIdentity = {
        sub: "google-sub-unverified",
        email: "google.unverified@example.test",
        email_verified: false,
        nonce: unverifiedFlow.nonce,
      };
      const unverifiedResponse = await finishGoogleFlow(unverifiedFlow, "unverified-code");
      assert.match(unverifiedResponse.headers.get("location"), /google_error=email_unverified/);
      assert.equal(await User.exists({ email: "google.unverified@example.test" }), null);

      const collisionUser = await User.create({
        name: "Already Linked Google User",
        email: "google.linked@example.test",
        googleId: "google-sub-linked-elsewhere",
        role: "PATIENT",
      });
      const collisionFlow = await startGoogleFlow();
      providerIdentity = {
        sub: collisionUser.googleId,
        email: fixtures.otherPatient.email,
        email_verified: true,
        nonce: collisionFlow.nonce,
      };
      const collisionResponse = await finishGoogleFlow(collisionFlow, "collision-code");
      assert.match(collisionResponse.headers.get("location"), /google_error=account_conflict/);
      assert.equal((await User.findById(collisionUser._id)).email, "google.linked@example.test");
    } finally {
      OAuth2Client.prototype.getToken = originalGetToken;
      OAuth2Client.prototype.verifyIdToken = originalVerifyIdToken;
    }
  });

  await t.test("email OTP verification and password reset use one-time hashed codes", async () => {
    const email = "otp.verification@example.test";
    const signup = await request("POST", "/api/auth/signup", null, {
      name: "OTP Verification User",
      email,
      password: "correct horse battery staple",
      confirmPassword: "correct horse battery staple",
    });
    assert.equal(signup.status, 201, JSON.stringify(signup.body));
    const unverifiedLogin = await request("POST", "/api/auth/login", null, {
      email,
      password: "correct horse battery staple",
    });
    assert.equal(unverifiedLogin.status, 403);
    assert.equal(unverifiedLogin.body.code, "EMAIL_NOT_VERIFIED");

    const verificationEmail = brevoRequests[brevoRequests.length - 1].body;
    assert.equal(verificationEmail.to[0].email, email);
    assert.equal(verificationEmail.sender.email, process.env.BREVO_SENDER_EMAIL);
    const verificationCode = verificationEmail.textContent.match(/: (\d{6})\n/)[1];
    const verificationRecord = await EmailOtp.findOne({
      userId: signup.body.data.id,
      purpose: "EMAIL_VERIFICATION",
    }).select("+otpHash");
    assert.ok(verificationRecord);
    assert.match(verificationRecord.otpHash, /^[a-f0-9]{64}$/);
    assert.notEqual(verificationRecord.otpHash, verificationCode);
    assert.ok(verificationRecord.expiresAt > new Date(Date.now() + 9 * 60 * 1000));

    const throttled = await request("POST", "/api/auth/send-otp", null, {
      email,
      purpose: "EMAIL_VERIFICATION",
    });
    assert.equal(throttled.status, 429);

    const resendUser = await User.create({
      name: "OTP Resend Endpoint User",
      email: "otp.resend@example.test",
      password: await bcrypt.hash("correct horse battery staple", 4),
      isEmailVerified: false,
    });
    const sent = await request("POST", "/api/auth/send-otp", null, {
      email: resendUser.email,
      purpose: "EMAIL_VERIFICATION",
    });
    assert.equal(sent.status, 200);
    assert.equal((await EmailOtp.findOne({ userId: resendUser._id })).purpose, "EMAIL_VERIFICATION");

    const invalidCode = verificationCode === "000000" ? "000001" : "000000";
    assert.equal((await request("POST", "/api/auth/verify-otp", null, {
      email,
      purpose: "EMAIL_VERIFICATION",
      otp: invalidCode,
    })).status, 400);
    const verified = await request("POST", "/api/auth/verify-otp", null, {
      email,
      purpose: "EMAIL_VERIFICATION",
      otp: verificationCode,
    });
    assert.equal(verified.status, 200);
    assert.equal(await EmailOtp.exists({ _id: verificationRecord._id }), null);
    assert.equal((await User.findById(signup.body.data.id)).isEmailVerified, true);
    assert.equal((await login(email)).length > 0, true);

    const googleEmail = "google.new@example.test";
    const emailCountBeforeGoogleRequests = brevoRequests.length;
    const googleVerification = await request("POST", "/api/auth/send-otp", null, {
      email: googleEmail,
      purpose: "EMAIL_VERIFICATION",
    });
    assert.equal(googleVerification.status, 409);
    const googlePasswordReset = await request("POST", "/api/auth/send-otp", null, {
      email: googleEmail,
      purpose: "PASSWORD_RESET",
    });
    assert.equal(googlePasswordReset.status, 200);
    assert.equal(brevoRequests.length, emailCountBeforeGoogleRequests);

    const resetEmail = "otp.password-reset@example.test";
    const resetUser = await User.create({
      name: "Password Reset User",
      email: resetEmail,
      password: await bcrypt.hash("old password value", 4),
      isEmailVerified: true,
    });
    const resetRequest = await request("POST", "/api/auth/send-otp", null, {
      email: resetEmail,
      purpose: "PASSWORD_RESET",
    });
    assert.equal(resetRequest.status, 200);
    const resetCode = brevoRequests[brevoRequests.length - 1].body.textContent.match(/: (\d{6})\n/)[1];
    const resetRecord = await EmailOtp.findOne({
      userId: resetUser._id,
      purpose: "PASSWORD_RESET",
    }).select("+otpHash");
    assert.ok(resetRecord);
    const verifiedReset = await request("POST", "/api/auth/verify-otp", null, {
      email: resetEmail,
      purpose: "PASSWORD_RESET",
      otp: resetCode,
    });
    assert.equal(verifiedReset.status, 200);
    assert.equal(typeof verifiedReset.body.resetToken, "string");
    assert.equal(await EmailOtp.exists({ _id: resetRecord._id }), null);
    assert.equal((await request("GET", "/api/auth/me", verifiedReset.body.resetToken)).status, 401);

    const reset = await request("POST", "/api/auth/reset-password", null, {
      resetToken: verifiedReset.body.resetToken,
      password: "new secure password",
    });
    assert.equal(reset.status, 200);
    const savedResetUser = await User.findById(resetUser._id);
    assert.equal(await bcrypt.compare("new secure password", savedResetUser.password), true);
    const replay = await request("POST", "/api/auth/reset-password", null, {
      resetToken: verifiedReset.body.resetToken,
      password: "another secure password",
    });
    assert.equal(replay.status, 401);
  });

  await t.test("profile APIs return and update only the authenticated user's profile", async () => {
    assert.equal((await request("GET", "/api/users/profile")).status, 401);

    const emptyProfile = await request("GET", "/api/users/profile", fixtures.patientToken);
    assert.equal(emptyProfile.status, 200);
    assert.equal(emptyProfile.body.data.id, fixtures.patient.id);
    assert.equal(emptyProfile.body.data.password, undefined);
    assert.equal(emptyProfile.body.data.profile.age, null);
    assert.equal(emptyProfile.body.data.healthProfile.heightCm, "");
    assert.equal(emptyProfile.body.data.profileCompletion.percentage, 17);

    const personal = await request("PUT", "/api/users/profile", fixtures.patientToken, {
      name: "Patient Updated",
      phone: "9876543210",
      dateOfBirth: "2000-01-01",
      gender: "Other",
    });
    assert.equal(personal.status, 200, JSON.stringify(personal.body));
    assert.equal(personal.body.data.name, "Patient Updated");
    assert.equal(personal.body.data.profile.age, new Date().getFullYear() - 2000);

    const genderPreference = await request("PUT", "/api/users/profile", fixtures.patientToken, {
      gender: "Prefer not to say",
    });
    assert.equal(genderPreference.status, 200, JSON.stringify(genderPreference.body));
    assert.equal(genderPreference.body.data.profile.gender, "Prefer not to say");

    const health = await request("PUT", "/api/users/health-profile", fixtures.patientToken, {
      heightCm: 172.5,
      weightKg: 68,
      bloodGroup: "O+",
      bloodPressure: "120/80",
      heartRate: 72,
      smokingStatus: "NEVER",
      alcoholConsumption: "NONE",
      physicalActivityLevel: "MODERATE",
    });
    assert.equal(health.status, 200, JSON.stringify(health.body));
    assert.equal(health.body.data.healthProfile.heightCm, 172.5);
    assert.equal(health.body.data.healthProfile.bodyTemperature, "");

    const invalidHealth = await request("PUT", "/api/users/health-profile", fixtures.patientToken, {
      heightCm: 0,
    });
    assert.equal(invalidHealth.status, 400);
    const unsupportedField = await request("PUT", "/api/users/profile", fixtures.patientToken, {
      userId: fixtures.otherPatient.id,
    });
    assert.equal(unsupportedField.status, 400);

    const history = await request("PUT", "/api/users/medical-history", fixtures.patientToken, {
      existingDiseases: ["Asthma"],
      allergies: ["Peanuts", "Pollen"],
      currentMedications: [],
      previousSurgeries: [],
      familyMedicalHistory: ["Heart disease"],
    });
    assert.equal(history.status, 200, JSON.stringify(history.body));
    assert.deepEqual(history.body.data.medicalHistory.allergies, ["Peanuts", "Pollen"]);
    assert.equal(history.body.data.password, undefined);

    const otherProfile = await request("GET", "/api/users/profile", await login(fixtures.otherPatient.email));
    assert.equal(otherProfile.status, 200);
    assert.equal(otherProfile.body.data.id, fixtures.otherPatient.id);
    assert.notEqual(otherProfile.body.data.name, personal.body.data.name);

    const doctorProfile = await request("GET", "/api/users/profile", await login(fixtures.doctorUser.email));
    assert.equal(doctorProfile.status, 200);
    assert.equal(doctorProfile.body.data.id, fixtures.doctorUser.id);
    const adminProfile = await request("GET", "/api/users/profile", await login(fixtures.admin.email));
    assert.equal(adminProfile.status, 200);
    assert.equal(adminProfile.body.data.id, fixtures.admin.id);

    const invalidMedicalHistory = await request("PUT", "/api/users/medical-history", fixtures.patientToken, {
      allergies: "not-an-array",
    });
    assert.equal(invalidMedicalHistory.status, 400);
  });

  await t.test("protected routes return 401 for a missing or invalid token", async () => {
    assert.equal((await request("GET", "/api/appointments/mine")).status, 401);
    const invalid = await request("GET", "/api/appointments/mine", "not-a-valid-jwt");
    assert.equal(invalid.status, 401);
    assert.equal((await request("POST", "/api/heart/predict", null, {})).status, 401);
  });

  await t.test("heart model endpoint validates input and requires current patient consent", async () => {
    const payload = {
      age: 63,
      sex: 1,
      cp: 1,
      trestbps: 145,
      chol: 233,
      fbs: 1,
      restecg: 2,
      thalach: 150,
      exang: 0,
      oldpeak: 2.3,
      slope: 0,
      ca: null,
      thal: null,
    };

    const invalid = await request("POST", "/api/heart/predict", fixtures.patientToken, {
      ...payload,
      cp: 4,
    });
    assert.equal(invalid.status, 400);

    const noConsentUser = await User.create({
      name: "Patient Without Consent",
      email: "patient.without.consent@example.test",
      password: await bcrypt.hash("correct horse battery staple", 4),
      role: "PATIENT",
    });
    const noConsentToken = await login(noConsentUser.email);
    const noConsent = await request("POST", "/api/heart/predict", noConsentToken, payload);
    assert.equal(noConsent.status, 403);

    const prediction = await request("POST", "/api/heart/predict", fixtures.patientToken, payload);
    assert.equal(prediction.status, 200, JSON.stringify(prediction.body));
    assert.equal(prediction.body.has_heart_disease, true);
    assert.equal(prediction.body.positive_class_probability, 0.75);
    assert.ok(prediction.body.assessmentId);
    const savedAssessment = await Prediction.findById(prediction.body.assessmentId);
    assert.ok(savedAssessment);
    assert.equal(savedAssessment.userId.toString(), fixtures.patient._id.toString());
    assert.equal(savedAssessment.diseaseContext.assessmentType, "HEART_DISEASE_MODEL");
    assert.equal(heartPredictionRequest.options.path, "/heart/predict");
    assert.deepEqual(heartPredictionRequest.body, payload);

    const history = await request("GET", "/api/history/mine", fixtures.patientToken);
    assert.equal(history.status, 200);
    const heartHistory = history.body.data.find((event) => event.id === `assessment-${savedAssessment.id}`);
    assert.ok(heartHistory);
    assert.equal(heartHistory.title, "Heart disease model assessment");
    assert.match(heartHistory.summary, /Positive-class score: 75.0%/);
    assert.deepEqual(heartHistory.modelInput, payload);
  });

  await t.test("patient creates and retrieves only their own assessment", async () => {
    const created = await request("POST", "/api/prediction", fixtures.patientToken, {
      firstName: "Patient",
      lastName: "One",
      age: 35,
      gender: "Other",
      symptoms: ["headache", "fatigue"],
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    fixtures.assessment = await Prediction.findById(created.body.data._id);
    assert.ok(fixtures.assessment);
    assert.equal(fixtures.assessment.userId.toString(), fixtures.patient._id.toString());
    assert.equal(fixtures.assessment.prediction.status, "AVAILABLE");
    assert.equal(fixtures.assessment.prediction.disease, "Test assessment result");

    const own = await request("GET", `/api/assessments/${fixtures.assessment.id}`, fixtures.patientToken);
    assert.equal(own.status, 200);
    const mine = await request("GET", "/api/assessments/mine", fixtures.patientToken);
    assert.equal(mine.status, 200);
    assert.ok(mine.body.data.some((assessment) => assessment._id === fixtures.assessment.id));

    fixtures.otherAssessment = await Prediction.create({
      userId: fixtures.otherPatient._id,
      firstName: "Patient",
      lastName: "Two",
      age: 42,
      gender: "Other",
      symptoms: ["cough"],
    });
    const crossUser = await request("GET", `/api/assessments/${fixtures.otherAssessment.id}`, fixtures.patientToken);
    assert.equal(crossUser.status, 403);
  });

  await t.test("patient creates and retrieves their own appointment", async () => {
    const created = await request("POST", "/api/appointments", fixtures.patientToken, {
      doctorId: fixtures.doctor.id,
      departmentId: fixtures.department.id,
      appointmentDate: futureDate(30),
      appointmentTime: "09:00",
      reason: "Routine consultation",
      assessmentId: fixtures.assessment.id,
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    fixtures.appointment = await Appointment.findById(created.body.data._id);
    assert.equal(fixtures.appointment.status, "PENDING");
    assert.equal(fixtures.appointment.patientId.toString(), fixtures.patient.id);

    const own = await request("GET", "/api/appointments/mine", fixtures.patientToken);
    assert.equal(own.status, 200);
    assert.ok(own.body.data.some((appointment) => appointment._id === fixtures.appointment.id));
    fixtures.otherAppointment = await Appointment.create({
      patientId: fixtures.otherPatient._id,
      doctorId: fixtures.unrelatedDoctor._id,
      departmentId: fixtures.department._id,
      appointmentDate: futureDate(31),
      appointmentTime: "09:00",
      reason: "Other patient's consultation",
      assessmentId: fixtures.otherAssessment._id,
    });
    const ownOnly = await request("GET", "/api/appointments/mine", fixtures.patientToken);
    assert.ok(ownOnly.body.data.every((appointment) => appointment.patientId._id === fixtures.patient.id));
  });

  await t.test("patient retrieves only their own health history", async () => {
    const own = await request("GET", "/api/history/mine", fixtures.patientToken);
    assert.equal(own.status, 200);
    assert.ok(own.body.data.length > 0);
    const other = await request("GET", `/api/history/patient/${fixtures.otherPatient.id}`, fixtures.patientToken);
    assert.equal(other.status, 403);
  });

  await t.test("patient creates emergency requests and sees only their notifications", async () => {
    const created = await request("POST", "/api/emergencies", fixtures.patientToken, {
      symptoms: "Need urgent clinical review",
      assessmentId: fixtures.assessment.id,
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    fixtures.emergency = await EmergencyRequest.findById(created.body.data._id);
    assert.equal(fixtures.emergency.status, "NEW");
    assert.equal(fixtures.emergency.patientId.toString(), fixtures.patient.id);
    const ownEmergencies = await request("GET", "/api/emergencies/mine", fixtures.patientToken);
    assert.equal(ownEmergencies.status, 200);
    assert.ok(ownEmergencies.body.data.some((item) => item._id === fixtures.emergency.id));

    const otherNotification = await Notification.create({
      recipient: fixtures.otherPatient._id,
      type: "TEST_PRIVATE",
      title: "Private notification",
      message: "Other user's notification",
    });
    await Notification.create({
      recipient: fixtures.patient._id,
      type: "TEST_OWN",
      title: "Own notification",
      message: "Visible to this patient",
    });
    const ownNotifications = await request("GET", "/api/notifications", fixtures.patientToken);
    assert.equal(ownNotifications.status, 200);
    assert.ok(ownNotifications.body.data.some((item) => item.type === "TEST_OWN"));
    assert.ok(ownNotifications.body.data.every((item) => item.recipient === fixtures.patient.id));
    const crossRead = await request("PATCH", `/api/notifications/${otherNotification.id}/read`, fixtures.patientToken);
    assert.equal(crossRead.status, 404);
    assert.equal((await Notification.findById(otherNotification.id)).read, false);
  });

  await t.test("doctor dashboard and assigned appointment APIs return only assigned records", async () => {
    fixtures.doctorToken = await login(fixtures.doctorUser.email);
    const dashboard = await request("GET", "/api/doctors/me/dashboard", fixtures.doctorToken);
    assert.equal(dashboard.status, 200);
    assert.equal(typeof dashboard.body.data.pendingAppointments, "number");
    assert.ok(dashboard.body.data.availableSlots.includes("09:00"));
    const duplicateSlot = await request("PATCH", "/api/doctors/me/slots", fixtures.doctorToken, {
      action: "add",
      slot: "09:00",
    });
    assert.equal(duplicateSlot.status, 409);
    const invalidSlot = await request("PATCH", "/api/doctors/me/slots", fixtures.doctorToken, {
      action: "add",
      slot: "9:00",
    });
    assert.equal(invalidSlot.status, 400);
    const addSlot = await request("PATCH", "/api/doctors/me/slots", fixtures.doctorToken, {
      action: "add",
      slot: "13:30",
    });
    assert.equal(addSlot.status, 200);
    assert.ok(addSlot.body.data.availableSlots.includes("13:30"));
    const availableSlots = await request(
      "GET",
      `/api/appointments/available?doctorId=${fixtures.doctor.id}&date=${futureDate(30)}`,
      fixtures.patientToken
    );
    assert.ok(availableSlots.body.data.includes("13:30"));
    const bookedSlotRemoval = await request("PATCH", "/api/doctors/me/slots", fixtures.doctorToken, {
      action: "remove",
      slot: "09:00",
    });
    assert.equal(bookedSlotRemoval.status, 409);
    const removeSlot = await request("PATCH", "/api/doctors/me/slots", fixtures.doctorToken, {
      action: "remove",
      slot: "13:30",
    });
    assert.equal(removeSlot.status, 200);
    assert.ok(!removeSlot.body.data.availableSlots.includes("13:30"));

    const assigned = await request("GET", "/api/appointments/assigned", fixtures.doctorToken);
    assert.equal(assigned.status, 200);
    assert.ok(assigned.body.data.some((appointment) => appointment._id === fixtures.appointment.id));
    assert.ok(assigned.body.data.every((appointment) => appointment.doctorId._id === fixtures.doctor.id));
    const unrelatedAssessment = await request("GET", `/api/assessments/${fixtures.otherAssessment.id}`, fixtures.doctorToken);
    assert.equal(unrelatedAssessment.status, 403);
    const unrelatedHistory = await request("GET", `/api/history/patient/${fixtures.otherPatient.id}`, fixtures.doctorToken);
    assert.equal(unrelatedHistory.status, 403);
  });

  await t.test("doctor can access assigned assessment and create its review", async () => {
    const assessment = await request("GET", `/api/assessments/${fixtures.assessment.id}`, fixtures.doctorToken);
    assert.equal(assessment.status, 200);
    const review = await request("PATCH", `/api/assessments/${fixtures.assessment.id}/review`, fixtures.doctorToken, {
      clinicalNotes: "Reviewed during the assigned consultation.",
    });
    assert.equal(review.status, 200);
    const stored = await Prediction.findById(fixtures.assessment.id);
    assert.equal(stored.reviewStatus, "REVIEWED");
    assert.equal(stored.reviewedBy.toString(), fixtures.doctorUser.id);
    assert.equal(stored.clinicalNotes, "Reviewed during the assigned consultation.");
  });

  await t.test("appointment lifecycle persists PENDING to CONFIRMED to COMPLETED", async () => {
    let persisted = await Appointment.findById(fixtures.appointment.id);
    assert.equal(persisted.status, "PENDING");

    const confirmed = await request("PATCH", `/api/appointments/${persisted.id}/status`, fixtures.doctorToken, {
      status: "CONFIRMED",
    });
    assert.equal(confirmed.status, 200);
    persisted = await Appointment.findById(persisted.id);
    assert.equal(persisted.status, "CONFIRMED");

    const completed = await request("PATCH", `/api/appointments/${persisted.id}/status`, fixtures.doctorToken, {
      status: "COMPLETED",
      clinicalNotes: "Consultation completed.",
    });
    assert.equal(completed.status, 200);
    persisted = await Appointment.findById(persisted.id);
    assert.equal(persisted.status, "COMPLETED");
    assert.ok(persisted.reviewedAt instanceof Date);
  });

  await t.test("patient can cancel their own pending appointment", async () => {
    const created = await request("POST", "/api/appointments", fixtures.patientToken, {
      doctorId: fixtures.doctor.id,
      departmentId: fixtures.department.id,
      appointmentDate: futureDate(32),
      appointmentTime: "10:00",
      reason: "Appointment to cancel",
    });
    assert.equal(created.status, 201);
    const cancelled = await request("PATCH", `/api/appointments/${created.body.data._id}/status`, fixtures.patientToken, {
      status: "CANCELLED",
    });
    assert.equal(cancelled.status, 200);
    assert.equal((await Appointment.findById(created.body.data._id)).status, "CANCELLED");
    const completedCancellation = await request("PATCH", `/api/appointments/${fixtures.appointment.id}/status`, fixtures.patientToken, {
      status: "CANCELLED",
    });
    assert.equal(completedCancellation.status, 409);
    const forbiddenCrossCancellation = await request("PATCH", `/api/appointments/${fixtures.otherAppointment.id}/status`, fixtures.patientToken, {
      status: "CANCELLED",
    });
    assert.equal(forbiddenCrossCancellation.status, 403);
  });

  await t.test("emergency lifecycle enforces authorization at every stage and persists each status", async () => {
    fixtures.unrelatedDoctorToken = await login(fixtures.unrelatedDoctorUser.email);
    for (const status of ["ACKNOWLEDGED", "IN_PROGRESS", "RESOLVED"]) {
      const forbidden = await request("PATCH", `/api/emergencies/${fixtures.emergency.id}/status`, fixtures.unrelatedDoctorToken, {
        status,
      });
      assert.equal(forbidden.status, 403);
      assert.equal((await EmergencyRequest.findById(fixtures.emergency.id)).status, "NEW");
    }

    for (const status of ["ACKNOWLEDGED", "IN_PROGRESS", "RESOLVED"]) {
      const updated = await request("PATCH", `/api/emergencies/${fixtures.emergency.id}/status`, fixtures.doctorToken, {
        status,
        ...(status === "RESOLVED" ? { resolutionNotes: "Care follow-up arranged." } : {}),
      });
      assert.equal(updated.status, 200, JSON.stringify(updated.body));
      assert.equal((await EmergencyRequest.findById(fixtures.emergency.id)).status, status);
    }
  });

  await t.test("non-admin roles receive 403 for admin APIs", async () => {
    const doctorDenied = await request("GET", "/api/admin/dashboard", fixtures.doctorToken);
    const patientDenied = await request("GET", "/api/admin/audit-logs", fixtures.patientToken);
    assert.equal(doctorDenied.status, 403);
    assert.equal(patientDenied.status, 403);
    assert.equal((await request("GET", "/api/admin/audit-logs", fixtures.doctorToken)).status, 403);
    assert.equal((await request("GET", "/api/users", fixtures.patientToken)).status, 403);
    assert.equal((await request("POST", "/api/users", fixtures.doctorToken, { name: "Forbidden" })).status, 403);
    assert.equal((await request("POST", "/api/departments", fixtures.doctorToken, { name: "Forbidden" })).status, 403);
    assert.equal((await request("DELETE", `/api/departments/${fixtures.department.id}`, fixtures.doctorToken)).status, 403);
    assert.equal((await request("GET", "/api/appointments", fixtures.patientToken)).status, 403);
    assert.equal((await request("GET", "/api/emergencies", fixtures.patientToken)).status, 403);
  });

  await t.test("admin dashboard and user, doctor, and department management APIs work", async () => {
    fixtures.adminToken = await login(fixtures.admin.email);
    const dashboard = await request("GET", "/api/admin/dashboard", fixtures.adminToken);
    assert.equal(dashboard.status, 200);
    assert.ok(dashboard.body.data.totalPatients >= 2);

    const users = await request("GET", "/api/users?role=PATIENT&page=1&limit=10", fixtures.adminToken);
    assert.equal(users.status, 200);
    assert.ok(users.body.data.some((user) => user._id === fixtures.patient.id));

    const department = await request("POST", "/api/departments", fixtures.adminToken, {
      name: "Admin Created Department",
      description: "Integration-test department",
    });
    assert.equal(department.status, 201);
    const updatedDepartment = await request("PATCH", `/api/departments/${department.body.data._id}`, fixtures.adminToken, {
      description: "Updated by admin",
    });
    assert.equal(updatedDepartment.status, 200);
    assert.equal(updatedDepartment.body.data.description, "Updated by admin");

    const managedDepartments = await request("GET", "/api/departments/manage", fixtures.adminToken);
    assert.equal(managedDepartments.status, 200);
    assert.ok(managedDepartments.body.data.some((item) => item._id === department.body.data._id));

    const createdPatient = await request("POST", "/api/users", fixtures.adminToken, {
      name: "Admin Added Patient",
      email: "admin.added.patient@example.test",
      password: "a secure password",
      role: "PATIENT",
    });
    assert.equal(createdPatient.status, 201, JSON.stringify(createdPatient.body));
    assert.equal(createdPatient.body.data.role, "PATIENT");
    assert.ok(await bcrypt.compare("a secure password", (await User.findById(createdPatient.body.data._id)).password));

    const adminRoleDenied = await request("POST", "/api/users", fixtures.adminToken, {
      name: "Admin from UI",
      email: "admin.from.ui@example.test",
      password: "a secure password",
      role: "ADMIN",
    });
    assert.equal(adminRoleDenied.status, 400);

    const createdAdminDoctor = await request("POST", "/api/users", fixtures.adminToken, {
      name: "Admin Added Doctor",
      email: "admin.added.doctor@example.test",
      password: "a secure password",
      role: "DOCTOR",
      departmentId: fixtures.department.id,
      licenseNumber: "ADMIN-ADDED-LICENSE",
      qualifications: ["MD"],
    });
    assert.equal(createdAdminDoctor.status, 201, JSON.stringify(createdAdminDoctor.body));
    assert.equal(createdAdminDoctor.body.data.role, "DOCTOR");
    assert.ok(await Doctor.findOne({ userId: createdAdminDoctor.body.data._id }));
    const adminCreatedDoctorUser = await User.findById(createdAdminDoctor.body.data._id);
    assert.equal(adminCreatedDoctorUser.doctorVerification.status, "NOT_SUBMITTED");
    const adminCreatedDoctorToken = await login(adminCreatedDoctorUser.email, "a secure password");
    assert.equal((await request("GET", "/api/doctors/me/dashboard", adminCreatedDoctorToken)).status, 403);

    const departmentToDeactivate = await request("POST", "/api/departments", fixtures.adminToken, {
      name: "Department for deactivation",
    });
    assert.equal(departmentToDeactivate.status, 201);
    const deactivatedDepartment = await request("DELETE", `/api/departments/${departmentToDeactivate.body.data._id}`, fixtures.adminToken);
    assert.equal(deactivatedDepartment.status, 200);
    assert.equal(deactivatedDepartment.body.data.isActive, false);
    assert.equal((await Department.findById(departmentToDeactivate.body.data._id)).isActive, false);
    const departmentsForManagement = await request("GET", "/api/departments/manage", fixtures.adminToken);
    assert.ok(departmentsForManagement.body.data.some((item) => item._id === departmentToDeactivate.body.data._id && !item.isActive));
    const publicDepartments = await request("GET", "/api/departments");
    assert.ok(publicDepartments.body.data.every((item) => item._id !== departmentToDeactivate.body.data._id));

    const createdDoctor = await request("POST", "/api/doctors", fixtures.adminToken, {
      userId: fixtures.newDoctorUser.id,
      departmentId: fixtures.department.id,
      licenseNumber: "TEST-LICENSE-NEW",
      qualifications: ["MD"],
      availableSlots: ["14:00"],
    });
    assert.equal(createdDoctor.status, 201);
    assert.ok(await Doctor.findOne({ userId: fixtures.newDoctorUser.id }));
    const newlyAssignedDoctor = await User.findById(fixtures.newDoctorUser.id);
    assert.equal(newlyAssignedDoctor.role, "DOCTOR");
    assert.equal(newlyAssignedDoctor.doctorVerification.status, "NOT_SUBMITTED");
    fixtures.newDoctorToken = await login(newlyAssignedDoctor.email);
    assert.equal((await request("GET", "/api/doctors/me/dashboard", fixtures.newDoctorToken)).status, 403);
    const doctors = await request("GET", "/api/doctors");
    assert.equal(doctors.status, 200);
    assert.ok(!doctors.body.data.some((doctor) => doctor._id === createdDoctor.body.data._id));

    const changedUser = await request("PATCH", `/api/users/${fixtures.otherPatient.id}/status`, fixtures.adminToken, {
      isActive: false,
    });
    assert.equal(changedUser.status, 200);
    assert.equal((await User.findById(fixtures.otherPatient.id)).isActive, false);

    const adminManagedAppointment = await request("POST", "/api/appointments", fixtures.patientToken, {
      doctorId: fixtures.doctor.id,
      departmentId: fixtures.department.id,
      appointmentDate: futureDate(33),
      appointmentTime: "11:00",
      reason: "Admin-managed appointment",
    });
    assert.equal(adminManagedAppointment.status, 201);
    const appointmentUpdate = await request("PATCH", `/api/appointments/${adminManagedAppointment.body.data._id}/status`, fixtures.adminToken, {
      status: "CANCELLED",
    });
    assert.equal(appointmentUpdate.status, 200);
    assert.equal((await Appointment.findById(adminManagedAppointment.body.data._id)).status, "CANCELLED");

    const adminManagedEmergency = await request("POST", "/api/emergencies", fixtures.patientToken, {
      symptoms: "Admin-managed emergency request",
    });
    assert.equal(adminManagedEmergency.status, 201);
    const emergencyUpdate = await request("PATCH", `/api/emergencies/${adminManagedEmergency.body.data._id}/status`, fixtures.adminToken, {
      status: "ACKNOWLEDGED",
    });
    assert.equal(emergencyUpdate.status, 200);
    assert.equal((await EmergencyRequest.findById(adminManagedEmergency.body.data._id)).status, "ACKNOWLEDGED");
  });

  await t.test("Health Library drafts require clinical approval and admin publication", async () => {
    const article = await request("POST", "/api/library", fixtures.adminToken, {
      title: { en: "Workflow test article", hi: "कार्यप्रवाह परीक्षण लेख" },
      slug: "workflow-test-article",
      category: "Preventive Care",
      summary: { en: "English summary.", hi: "हिंदी सारांश।" },
      contentSections: [{
        id: "overview",
        title: { en: "Overview", hi: "परिचय" },
        body: { en: "English content.", hi: "हिंदी सामग्री।" },
      }],
      publicationStatus: "published",
      reviewedBy: fixtures.doctorUser.id,
      reviewedAt: new Date().toISOString(),
    });
    assert.equal(article.status, 201, JSON.stringify(article.body));
    const articleId = article.body.data._id;
    assert.equal(article.body.data.publicationStatus, "draft");
    assert.equal(article.body.data.reviewedBy, null);

    const patientDenied = await request("GET", "/api/library/admin", fixtures.patientToken);
    assert.equal(patientDenied.status, 403);
    const adminQueue = await request("GET", "/api/library/admin?status=draft", fixtures.adminToken);
    assert.equal(adminQueue.status, 200);
    assert.ok(adminQueue.body.data.some((item) => item._id === articleId));
    const publicDrafts = await request("GET", "/api/library");
    assert.ok(!publicDrafts.body.data.some((item) => item._id === articleId));

    const submitted = await request("PATCH", `/api/library/${articleId}/submit-review`, fixtures.adminToken);
    assert.equal(submitted.status, 200);
    assert.equal(submitted.body.data.publicationStatus, "in_review");
    fixtures.unrelatedDoctorToken = await login(fixtures.unrelatedDoctorUser.email);
    const approvalWithoutQualification = await request("PATCH", `/api/library/${articleId}/approve`, fixtures.unrelatedDoctorToken);
    assert.equal(approvalWithoutQualification.status, 409);
    assert.equal((await HealthArticle.findById(articleId)).publicationStatus, "in_review");
    const approved = await request("PATCH", `/api/library/${articleId}/approve`, fixtures.doctorToken);
    assert.equal(approved.status, 200);
    assert.equal(approved.body.data.publicationStatus, "approved");
    assert.equal(approved.body.data.reviewedBy, fixtures.doctorUser.id);

    const ignoredClientReviewFields = await request("PUT", `/api/library/${articleId}`, fixtures.adminToken, {
      publicationStatus: "published",
      reviewedBy: fixtures.admin.id,
      reviewedAt: new Date().toISOString(),
    });
    assert.equal(ignoredClientReviewFields.status, 200);
    assert.equal(ignoredClientReviewFields.body.data.publicationStatus, "approved");
    assert.equal(ignoredClientReviewFields.body.data.reviewedBy, fixtures.doctorUser.id);

    const published = await request("PATCH", `/api/library/${articleId}/publish`, fixtures.adminToken);
    assert.equal(published.status, 200);
    assert.equal(published.body.data.publicationStatus, "published");
    const publicArticles = await request("GET", "/api/library");
    const publicArticleCard = publicArticles.body.data.find((item) => item._id === articleId);
    assert.ok(publicArticleCard);
    assert.equal(publicArticleCard.reviewer.name, fixtures.doctorUser.name);
    assert.deepEqual(publicArticleCard.reviewer.qualifications, ["MBBS"]);
    assert.ok(publicArticleCard.reviewedAt);
    const publicArticleDetail = await request("GET", "/api/library/workflow-test-article");
    assert.equal(publicArticleDetail.status, 200);
    assert.equal(publicArticleDetail.body.data.reviewer.name, fixtures.doctorUser.name);
    assert.deepEqual(publicArticleDetail.body.data.reviewer.qualifications, ["MBBS"]);
    assert.ok(publicArticleDetail.body.data.reviewedAt);

    await HealthArticle.findByIdAndUpdate(articleId, { indexable: false });
    const publicNoIndexArticle = await request("GET", "/api/library");
    assert.ok(publicNoIndexArticle.body.data.some((item) => item._id === articleId));

    const previousSiteUrl = process.env.PUBLIC_SITE_URL;
    process.env.PUBLIC_SITE_URL = "https://swasthalife.vercel.app";
    try {
      const sitemapResponse = await request("GET", "/sitemap.xml");
      assert.equal(sitemapResponse.status, 200);
      assert.match(sitemapResponse.headers.get("content-type"), /application\/xml/);
      assert.match(sitemapResponse.text, /<loc>https:\/\/swasthalife\.vercel\.app\/<\/loc>/);
    } finally {
      if (previousSiteUrl === undefined) delete process.env.PUBLIC_SITE_URL;
      else process.env.PUBLIC_SITE_URL = previousSiteUrl;
    }

    const substantiveEdit = await request("PUT", `/api/library/${articleId}`, fixtures.adminToken, {
      summary: { en: "Updated English summary.", hi: "अद्यतन हिंदी सारांश।" },
    });
    assert.equal(substantiveEdit.status, 200);
    assert.equal(substantiveEdit.body.data.publicationStatus, "in_review");
    assert.equal(substantiveEdit.body.data.reviewedBy, null);
    const hiddenPendingRevision = await request("GET", "/api/library");
    assert.ok(!hiddenPendingRevision.body.data.some((item) => item._id === articleId));
  });

  await t.test("admin can list appointments, emergencies, and audit logs", async () => {
    const appointments = await request("GET", "/api/appointments", fixtures.adminToken);
    assert.equal(appointments.status, 200);
    assert.ok(appointments.body.data.some((appointment) => appointment._id === fixtures.appointment.id));
    const emergencies = await request("GET", "/api/emergencies", fixtures.adminToken);
    assert.equal(emergencies.status, 200);
    assert.ok(emergencies.body.data.some((emergency) => emergency._id === fixtures.emergency.id));
    const logs = await request("GET", "/api/admin/audit-logs?action=appointment.created", fixtures.adminToken);
    assert.equal(logs.status, 200);
    assert.ok(logs.body.data.some((log) => log.action === "appointment.created"));
  });

  await t.test("invalid tokens and role restrictions remain enforced", async () => {
    const forged = jwt.sign({ userId: fixtures.patient.id, role: "ADMIN" }, "wrong-secret");
    assert.equal((await request("GET", "/api/admin/dashboard", forged)).status, 401);
    assert.equal((await request("GET", "/api/doctors/me/dashboard", fixtures.patientToken)).status, 403);
    assert.equal((await request("GET", "/api/emergencies", fixtures.doctorToken)).status, 200);
  });

  await t.test("medical chatbot proxy enforces auth and conversation ownership", async () => {
    const previousFetch = global.fetch;
    const previousServiceUrl = process.env.MEDICAL_CHATBOT_URL;
    const previousServiceToken = process.env.MEDICAL_CHATBOT_TOKEN;
    const flaskConversationId = "10c8fe5d-09c7-4a1b-9bb2-0adee88406b9";
    const forwardedRequests = [];
    process.env.MEDICAL_CHATBOT_URL = "http://127.0.0.1:8080";
    process.env.MEDICAL_CHATBOT_TOKEN = "integration-test-service-token";
    global.fetch = async (url, options) => {
      if (String(url).startsWith("http://127.0.0.1:8080/")) {
        forwardedRequests.push({ url: String(url), options });
        if (String(url).endsWith("/health")) {
          return new Response(JSON.stringify({ status: "ok" }), { status: 200 });
        }
        return new Response(JSON.stringify({
          answer: "General medical information.",
          conversation_id: flaskConversationId,
          sources: [{ source: "data/Medical_book.pdf" }],
        }), { status: 200 });
      }
      return previousFetch(url, options);
    };

    try {
      const unauthorized = await request("POST", "/api/chatbot/chat", null, { question: "What is acne?" });
      assert.equal(unauthorized.status, 401);

      const first = await request("POST", "/api/chatbot/chat", fixtures.patientToken, { question: "What is acne?" });
      assert.equal(first.status, 200, JSON.stringify(first.body));
      assert.equal(first.body.data.answer, "General medical information.");
      assert.notEqual(first.body.data.conversationId, flaskConversationId);
      assert.equal(JSON.stringify(first.body).includes(flaskConversationId), false);
      assert.equal(JSON.stringify(first.body).includes(process.env.MEDICAL_CHATBOT_TOKEN), false);
      assert.deepEqual(first.body.data.sources, [{ source: "data/Medical_book.pdf" }]);
      assert.equal(forwardedRequests[0].options.headers.Authorization, "Bearer integration-test-service-token");
      assert.deepEqual(JSON.parse(forwardedRequests[0].options.body), { question: "What is acne?" });

      const followUp = await request("POST", "/api/chatbot/chat", fixtures.patientToken, {
        question: "Can it be treated?",
        conversationId: first.body.data.conversationId,
      });
      assert.equal(followUp.status, 200);
      assert.deepEqual(JSON.parse(forwardedRequests[1].options.body), {
        question: "Can it be treated?",
        conversation_id: flaskConversationId,
      });

      const otherPatient = await User.create({
        name: "Chatbot Cross-User Patient",
        email: "chatbot.cross-user@example.test",
        password: await bcrypt.hash("correct horse battery staple", 4),
        role: "PATIENT",
      });
      await HealthConsent.create({
        userId: otherPatient._id,
        consentStatus: true,
        consentTimestamp: new Date(),
        consentVersion: HEALTH_CONSENT_VERSION,
      });
      const otherPatientToken = await login(otherPatient.email);
      const crossUser = await request("POST", "/api/chatbot/chat", otherPatientToken, {
        question: "Continue that chat",
        conversationId: first.body.data.conversationId,
      });
      assert.equal(crossUser.status, 404);
      assert.equal(forwardedRequests.length, 2);

      const health = await request("GET", "/api/chatbot/health");
      assert.equal(health.status, 200);
      assert.deepEqual(health.body, { status: "ok" });
    } finally {
      global.fetch = previousFetch;
      if (previousServiceUrl === undefined) delete process.env.MEDICAL_CHATBOT_URL;
      else process.env.MEDICAL_CHATBOT_URL = previousServiceUrl;
      if (previousServiceToken === undefined) delete process.env.MEDICAL_CHATBOT_TOKEN;
      else process.env.MEDICAL_CHATBOT_TOKEN = previousServiceToken;
    }
  });

  await t.test("logout revokes the active JWT session and clears authentication cookies", async () => {
    const response = await request("POST", "/api/auth/logout", fixtures.patientToken);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("set-cookie"), /token=;/);
    const revokedSession = await request("GET", "/api/auth/me", fixtures.patientToken);
    assert.equal(revokedSession.status, 401);
  });
});
