const bcrypt = require("bcryptjs");
const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const Doctor = require("../models/Doctor");
const Department = require("../models/Department");
const { writeAuditLog } = require("../services/auditLogService");
const {
  uploadDoctorDocument,
  deleteDoctorDocument,
} = require("../services/doctorVerificationStorage");
const csrfProtection = require("../middleware/csrfProtection");

const GOOGLE_STATE_COOKIE = "google_oauth_state";
const GOOGLE_STATE_MAX_AGE = 10 * 60 * 1000;

const authCookieOptions = () => {
  const sameSite = (
    process.env.COOKIE_SAME_SITE ||
    (process.env.NODE_ENV === "production" ? "none" : "lax")
  ).toLowerCase();
  if (!["strict", "lax", "none"].includes(sameSite)) {
    throw new Error("COOKIE_SAME_SITE must be strict, lax, or none");
  }
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || sameSite === "none",
    sameSite,
    path: "/",
  };
};

const configuredGoogleClient = () => {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) return null;
  return new OAuth2Client(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI);
};

const frontendUrl = () => {
  const value = process.env.FRONTEND_URL;
  if (!value) return null;
  try {
    const url = new URL(value);
    if (
      url.username ||
      url.password ||
      (process.env.NODE_ENV === "production" && url.protocol !== "https:")
    ) return null;
    return url.origin;
  } catch {
    return null;
  }
};

const redirectGoogleResult = (res, result) => {
  const origin = frontendUrl();
  if (!origin) {
    return res.status(503).json({ message: "Google sign-in is not configured for this application." });
  }
  const url = new URL("/auth/callback", origin);
  if (result) url.searchParams.set("google_error", result);
  return res.redirect(303, url.toString());
};

const clearGoogleState = (res) => res.clearCookie(GOOGLE_STATE_COOKIE, authCookieOptions());

const googleFailure = async (req, res, failureReason, redirectCode = "sign_in_failed") => {
  await writeAuditLog({
    req,
    action: "auth.google.failure",
    resourceType: "AUTH",
    success: false,
    failureReason,
  });
  clearGoogleState(res);
  return redirectGoogleResult(res, redirectCode);
};

const issueSession = (res, user) => {
  const token = jwt.sign(
    {
      userId: user._id,
      email: user.email,
      role: user.role,
      tokenVersion: user.tokenVersion || 0,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
  res.cookie("token", token, {
    ...authCookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return token;
};

const saveGoogleIdentity = async (payload) => {
  const normalizedEmail = payload.email.trim().toLowerCase();
  const googleProfile = {
    name: typeof payload.name === "string" && payload.name.trim()
      ? payload.name.trim()
      : normalizedEmail.split("@")[0],
    email: normalizedEmail,
    emailVerified: true,
    picture: typeof payload.picture === "string" && payload.picture.startsWith("https://")
      ? payload.picture
      : undefined,
  };

  let user = await User.findOne({ googleId: payload.sub }).select("+googleId");
  if (user) {
    if (!user.isActive) {
      const error = new Error("Google account is inactive");
      error.code = "ACCOUNT_INACTIVE";
      throw error;
    }
    const conflictingEmail = await User.exists({
      email: normalizedEmail,
      _id: { $ne: user._id },
    });
    if (conflictingEmail) return null;
    user.googleProfile = googleProfile;
    await user.save();
    return user;
  }

  user = await User.findOne({ email: normalizedEmail }).select("+googleId");
  if (user) {
    if (!user.isActive) {
      const error = new Error("SwasthaLife account is inactive");
      error.code = "ACCOUNT_INACTIVE";
      throw error;
    }
    if (user.googleId && user.googleId !== payload.sub) return null;
    user = await User.findOneAndUpdate(
      {
        _id: user._id,
        $or: [{ googleId: { $exists: false } }, { googleId: null }],
      },
      { $set: { googleId: payload.sub, googleProfile } },
      { new: true, runValidators: true, select: "+googleId" }
    );
    return user;
  }

  try {
    return await User.create({
      name: googleProfile.name,
      email: normalizedEmail,
      googleId: payload.sub,
      googleProfile,
      role: "PATIENT",
    });
  } catch (error) {
    if (error.code !== 11000) throw error;

    const existing = await User.findOne({ email: normalizedEmail }).select("+googleId");
    if (!existing || (existing.googleId && existing.googleId !== payload.sub)) return null;
    return User.findOneAndUpdate(
      {
        _id: existing._id,
        $or: [{ googleId: { $exists: false } }, { googleId: null }],
      },
      { $set: { googleId: payload.sub, googleProfile } },
      { new: true, runValidators: true, select: "+googleId" }
    );
  }
};

exports.startGoogleAuth = (req, res) => {
  const client = configuredGoogleClient();
  if (!client || !frontendUrl()) {
    return redirectGoogleResult(res, "configuration");
  }

  const state = crypto.randomBytes(32).toString("base64url");
  const nonce = crypto.randomBytes(32).toString("base64url");
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
  res.cookie(GOOGLE_STATE_COOKIE, `${state}.${nonce}.${codeVerifier}`, {
    ...authCookieOptions(),
    httpOnly: true,
    maxAge: GOOGLE_STATE_MAX_AGE,
  });

  return res.redirect(client.generateAuthUrl({
    scope: ["openid", "email", "profile"],
    state,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  }));
};

exports.googleAuthCallback = async (req, res) => {
  const stateCookie = req.cookies?.[GOOGLE_STATE_COOKIE] || "";
  const [storedState, nonce, codeVerifier, ...extra] = stateCookie.split(".");
  const state = typeof req.query.state === "string" ? req.query.state : "";
  const expectedState = Buffer.from(storedState || "");
  const receivedState = Buffer.from(state);
  if (
    !storedState ||
    !nonce ||
    !codeVerifier ||
    extra.length ||
    expectedState.length !== receivedState.length ||
    !crypto.timingSafeEqual(expectedState, receivedState)
  ) {
    return googleFailure(req, res, "INVALID_OAUTH_STATE", "sign_in_failed");
  }

  if (req.query.error || typeof req.query.code !== "string") {
    return googleFailure(req, res, "OAUTH_AUTHORIZATION_DENIED", "cancelled");
  }

  const client = configuredGoogleClient();
  if (!client || !frontendUrl()) {
    return googleFailure(req, res, "OAUTH_NOT_CONFIGURED", "configuration");
  }

  try {
    const { tokens } = await client.getToken({
      code: req.query.code,
      codeVerifier,
    });
    if (!tokens.id_token) {
      return googleFailure(req, res, "MISSING_ID_TOKEN");
    }

    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (
      !payload ||
      payload.nonce !== nonce ||
      typeof payload.sub !== "string" ||
      !payload.sub
    ) {
      return googleFailure(req, res, "INVALID_OIDC_IDENTITY");
    }
    if (typeof payload.email !== "string" || payload.email_verified !== true) {
      return googleFailure(req, res, "UNVERIFIED_EMAIL", "email_unverified");
    }

    const user = await saveGoogleIdentity(payload);
    if (!user) {
      return googleFailure(req, res, "ACCOUNT_LINK_CONFLICT", "account_conflict");
    }
    if (!user.isActive) {
      return googleFailure(req, res, "ACCOUNT_INACTIVE", "account_inactive");
    }

    await writeAuditLog({
      req,
      actorUserId: user._id,
      actorRole: user.role,
      action: "auth.google.success",
      resourceType: "AUTH",
      resourceId: user._id,
    });
    issueSession(res, user);
    clearGoogleState(res);
    return redirectGoogleResult(res);
  } catch (error) {
    if (error.code === "ACCOUNT_INACTIVE") {
      return googleFailure(req, res, error.code, "account_inactive");
    }
    if (error.code === 11000) {
      return googleFailure(req, res, "ACCOUNT_LINK_CONFLICT", "account_conflict");
    }
    console.error("Google OAuth callback failed:", { name: error.name });
    return googleFailure(req, res, "OAUTH_PROVIDER_FAILURE");
  }
};

// Signup Controller
exports.signup = async (req, res, next) => {
  let uploadedDocument;
  let createdUser;
  try {
    const { name, email, password, phone } = req.body;
    const role = req.body.role || "PATIENT";
    const normalizedEmail = email.trim().toLowerCase();

    const userExist = await User.findOne({ email: normalizedEmail });
    if (userExist) {
      return res.status(400).json({ message: "User already exists" });
    }

    let department;
    if (role === "DOCTOR") {
      department = await Department.findOne({ _id: req.body.departmentId, isActive: true });
      if (!department) {
        return res.status(400).json({ message: "Select an active department" });
      }
      if (await Doctor.exists({ licenseNumber: req.body.licenseNumber.trim() })) {
        return res.status(400).json({ message: "A doctor with this license number already exists" });
      }
    }

    const userId = new mongoose.Types.ObjectId();
    if (role === "DOCTOR") {
      uploadedDocument = await uploadDoctorDocument(userId.toString(), req.file);
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      _id: userId,
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: phone?.trim() || undefined,
      role,
      profile: Object.fromEntries(
        Object.entries(req.body.profile || {}).filter(([, value]) => value !== "" && value !== null && value !== undefined)
      ),
      healthProfile: role === "PATIENT"
        ? Object.fromEntries(
          Object.entries(req.body.healthProfile || {}).filter(([, value]) => value !== "" && value !== null && value !== undefined)
        )
        : undefined,
      medicalHistory: role === "PATIENT" ? req.body.medicalHistory : undefined,
      professionalProfile: role === "DOCTOR"
        ? Object.fromEntries(
          Object.entries(req.body.professionalProfile || {}).filter(([, value]) => value !== "" && value !== null && value !== undefined)
        )
        : undefined,
      doctorVerification: role === "DOCTOR"
        ? { status: "PENDING", document: uploadedDocument }
        : undefined,
    });
    createdUser = user;

    if (role === "DOCTOR") {
      try {
        await Doctor.create({
          userId: user._id,
          departmentId: department._id,
          licenseNumber: req.body.licenseNumber.trim(),
          qualifications: req.body.professionalProfile?.qualification
            ? req.body.professionalProfile.qualification.split(",").map((value) => value.trim()).filter(Boolean)
            : [],
          bio: req.body.professionalProfile?.summary,
          isAvailable: false,
        });
      } catch (error) {
        await User.deleteOne({ _id: user._id });
        createdUser = null;
        throw error;
      }
    }

    res.status(201).json({
      message: role === "DOCTOR" ? "Signup successful. Your doctor account is pending verification." : "Signup successful",
      data: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        ...(role === "DOCTOR" ? { verificationStatus: "PENDING" } : {}),
      },
    });
  } catch (error) {
    if (uploadedDocument && !createdUser) {
      try {
        await deleteDoctorDocument(uploadedDocument.storagePath);
      } catch (cleanupError) {
        console.error("Failed to clean up an unclaimed doctor document:", cleanupError.message);
      }
    }
    next(error);
  }
};

// Login Controller
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      await writeAuditLog({
        req,
        action: "auth.login.failure",
        resourceType: "AUTH",
        success: false,
        failureReason: "INVALID_CREDENTIALS",
      });
      return res.status(401).json({ message: "Invalid credentials" });
    }
    if (!user.isActive) {
      await writeAuditLog({
        req,
        actorUserId: user._id,
        actorRole: user.role,
        action: "auth.login.failure",
        resourceType: "AUTH",
        resourceId: user._id,
        success: false,
        failureReason: "ACCOUNT_INACTIVE",
      });
      return res.status(403).json({ message: "Account is inactive" });
    }

    const isPasswordValid = user.password && await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      await writeAuditLog({
        req,
        actorUserId: user._id,
        actorRole: user.role,
        action: "auth.login.failure",
        resourceType: "AUTH",
        resourceId: user._id,
        success: false,
        failureReason: "INVALID_CREDENTIALS",
      });
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = issueSession(res, user);

    await writeAuditLog({
      req,
      actorUserId: user._id,
      actorRole: user.role,
      action: "auth.login.success",
      resourceType: "AUTH",
      resourceId: user._id,
    });

    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        doctorVerificationStatus: user.doctorVerification?.status || "NOT_SUBMITTED",
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

exports.logout = async (req, res) => {
  await User.updateOne({ _id: req.user.userId }, { $inc: { tokenVersion: 1 } });
  await writeAuditLog({
    req,
    action: "auth.logout",
    resourceType: "AUTH",
  });
  res.clearCookie("token", authCookieOptions());
  csrfProtection.clearCsrfCookie(res);
  res.status(200).json({ message: "Logout successful" });
};
