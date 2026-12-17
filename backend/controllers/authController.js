const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const Doctor = require("../models/Doctor");
const Department = require("../models/Department");
const { writeAuditLog } = require("../services/auditLogService");
const {
  uploadDoctorDocument,
  deleteDoctorDocument,
} = require("../services/doctorVerificationStorage");
const csrfProtection = require("../middleware/csrfProtection");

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

    const isPasswordValid = await bcrypt.compare(password, user.password);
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

    const token = jwt.sign(
      { userId: user._id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.cookie("token", token, {
      ...authCookieOptions(),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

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
  await writeAuditLog({
    req,
    action: "auth.logout",
    resourceType: "AUTH",
  });
  res.clearCookie("token", authCookieOptions());
  csrfProtection.clearCsrfCookie(res);
  res.status(200).json({ message: "Logout successful" });
};
