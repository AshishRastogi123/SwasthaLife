const mongoose = require("mongoose");

const emailOtpSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    purpose: {
      type: String,
      enum: ["EMAIL_VERIFICATION", "PASSWORD_RESET"],
      required: true,
    },
    otpHash: {
      type: String,
      required: true,
      select: false,
    },
    expiresAt: {
      type: Date,
      required: true,
      expires: 0,
    },
    lastSentAt: {
      type: Date,
      required: true,
    },
    attempts: {
      type: Number,
      min: 0,
      default: 0,
    },
  },
  { timestamps: true }
);

emailOtpSchema.index({ userId: 1, purpose: 1 }, { unique: true });

module.exports = mongoose.model("EmailOtp", emailOtpSchema);
