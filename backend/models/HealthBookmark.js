const mongoose = require("mongoose");

const healthBookmarkSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  articleId: { type: mongoose.Schema.Types.ObjectId, ref: "HealthArticle", required: true },
}, { timestamps: true });

healthBookmarkSchema.index({ userId: 1, articleId: 1 }, { unique: true });

module.exports = mongoose.model("HealthBookmark", healthBookmarkSchema);
