const mongoose = require("mongoose");

const localizedString = {
  en: { type: String, default: "" },
  hi: { type: String, default: "" },
};

const contentSectionSchema = new mongoose.Schema({
  id: { type: String, required: true, trim: true },
  title: { en: { type: String, default: "" }, hi: { type: String, default: "" } },
  body: { en: { type: String, default: "" }, hi: { type: String, default: "" } },
  order: { type: Number, default: 0 },
}, { _id: false });

const referenceSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  url: { type: String, required: true, trim: true },
  organization: { type: String, default: "", trim: true },
  accessedAt: Date,
}, { _id: false });

const healthArticleSchema = new mongoose.Schema({
  title: localizedString,
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  category: { type: String, required: true, trim: true },
  summary: { en: { type: String, default: "" }, hi: { type: String, default: "" } },
  contentSections: { type: [contentSectionSchema], default: [] },
  coverImage: { type: String, default: "" },
  imageAlt: localizedString,
  tags: { type: [String], default: [] },
  keywords: {
    en: { type: [String], default: [] },
    hi: { type: [String], default: [] },
    hinglish: { type: [String], default: [] },
  },
  faqs: [{
    question: localizedString,
    answer: localizedString,
  }],
  references: { type: [referenceSchema], default: [] },
  readingTime: { type: Number, default: 1, min: 1 },
  featured: { type: Boolean, default: false },
  viewCount: { type: Number, default: 0, min: 0 },
  author: { type: mongoose.Schema.Types.Mixed, default: null },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reviewedAt: Date,
  reviewDueAt: Date,
  publicationStatus: {
    type: String,
    enum: ["draft", "in_review", "revision_requested", "approved", "published", "archived"],
    default: "draft",
  },
  revisionRequest: {
    comments: { type: String, default: "" },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    requestedAt: Date,
  },
  publishedAt: Date,
  seoTitle: localizedString,
  metaDescription: localizedString,
  focusKeyword: localizedString,
  secondaryKeywords: {
    en: { type: [String], default: [] },
    hi: { type: [String], default: [] },
  },
  socialImage: { type: String, default: "" },
  indexable: { type: Boolean, default: true },
  slugHistory: { type: [String], default: [] },
}, { timestamps: true });

healthArticleSchema.index({ publicationStatus: 1, publishedAt: -1 });
healthArticleSchema.index({ category: 1, publicationStatus: 1 });
healthArticleSchema.index({ featured: -1, publishedAt: -1 });
healthArticleSchema.index({ title: "text", "title.en": "text", "title.hi": "text", "summary.en": "text", "summary.hi": "text", tags: "text" });

module.exports = mongoose.model("HealthArticle", healthArticleSchema);
