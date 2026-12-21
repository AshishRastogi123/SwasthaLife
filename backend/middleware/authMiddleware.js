const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { writeAuditLog } = require("../services/auditLogService");

const authMiddleware = async (req, res, next) => {
  try {
    const token =
      req.cookies?.token ||
      req.headers.authorization?.split(" ")[1];

    if (!token) {
      await writeAuditLog({
        req,
        action: "security.unauthorized",
        resourceType: "API",
        success: false,
        failureReason: "MISSING_CREDENTIALS",
      });
      return res.status(401).json({
        message: "Unauthorized: Token missing",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.purpose) {
      await writeAuditLog({
        req,
        action: "security.unauthorized",
        resourceType: "API",
        success: false,
        failureReason: "WRONG_TOKEN_PURPOSE",
      });
      return res.status(401).json({ message: "Unauthorized: Invalid token purpose" });
    }
    const user = await User.findById(decoded.userId).select("_id name email role isActive tokenVersion doctorVerification.status");
    if (!user || !user.isActive) {
      await writeAuditLog({
        req,
        actorUserId: user?._id || decoded.userId,
        actorRole: user?.role || "UNKNOWN",
        action: "security.unauthorized",
        resourceType: "API",
        success: false,
        failureReason: "ACCOUNT_UNAVAILABLE",
      });
      return res.status(401).json({ message: "Unauthorized: Account unavailable" });
    }
    if ((decoded.tokenVersion || 0) !== (user.tokenVersion || 0)) {
      await writeAuditLog({
        req,
        actorUserId: user._id,
        actorRole: user.role,
        action: "security.unauthorized",
        resourceType: "API",
        resourceId: user._id,
        success: false,
        failureReason: "REVOKED_SESSION",
      });
      return res.status(401).json({ message: "Unauthorized: Session expired" });
    }
    req.user = {
      userId: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      doctorVerificationStatus: user.doctorVerification?.status || "NOT_SUBMITTED",
    };
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      await writeAuditLog({
        req,
        action: "security.unauthorized",
        resourceType: "API",
        success: false,
        failureReason: "INVALID_CREDENTIALS",
      });
    }
    return res.status(401).json({
      message: "Unauthorized: Invalid token",
    });
  }
};

module.exports = authMiddleware;
