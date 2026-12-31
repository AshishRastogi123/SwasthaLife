const HealthArticle = require("../models/HealthArticle");
const HealthBookmark = require("../models/HealthBookmark");
const Doctor = require("../models/Doctor");
const User = require("../models/User");
const { sanitizeSearch, escapeRegex, publicProjection } = require("../services/healthLibraryService");

const publishedFilter = { publicationStatus: "published" };

const editableArticleFields = [
  "title", "slug", "category", "summary", "contentSections", "coverImage", "imageAlt",
  "tags", "keywords", "faqs", "references", "readingTime", "featured", "seoTitle",
  "metaDescription", "focusKeyword", "secondaryKeywords", "socialImage", "indexable",
];
const substantiveArticleFields = new Set([
  "title", "slug", "category", "summary", "contentSections", "imageAlt", "tags",
  "keywords", "faqs", "references",
]);
const pickEditableFields = (input) => Object.fromEntries(
  editableArticleFields
    .filter((field) => input && typeof input === "object" && !Array.isArray(input) && Object.prototype.hasOwnProperty.call(input, field))
    .map((field) => [field, input[field]])
);

const normalizeQualifications = (values) => [...new Set(
  values.flatMap((value) => String(value || "").split(","))
    .map((value) => value.trim())
    .filter(Boolean)
)];

const attachReviewerDetails = async (articles) => {
  const rows = Array.isArray(articles) ? articles : [articles];
  const reviewerIds = rows
    .map((article) => article?.reviewedBy?._id || article?.reviewedBy)
    .filter(Boolean);
  if (!reviewerIds.length) return rows.map((article) => ({ ...article, reviewer: null }));

  const doctors = await Doctor.find({ userId: { $in: reviewerIds } })
    .select("userId qualifications").lean();
  const qualificationsByUserId = new Map(
    doctors.map((doctor) => [String(doctor.userId), doctor.qualifications || []])
  );
  return rows.map((article) => {
    const user = article.reviewedBy && typeof article.reviewedBy === "object"
      ? article.reviewedBy
      : null;
    if (!user?.name) return { ...article, reviewer: null };
    const qualifications = normalizeQualifications([
      user.professionalProfile?.qualification,
      ...(qualificationsByUserId.get(String(user._id)) || []),
    ]);
    return {
      ...article,
      reviewer: {
        name: user.name,
        qualifications,
        specialization: user.professionalProfile?.specialization || "",
      },
    };
  });
};

const reviewerPopulate = {
  path: "reviewedBy",
  select: "name professionalProfile.qualification professionalProfile.specialization",
  match: { role: "DOCTOR", "doctorVerification.status": "APPROVED" },
};

const listArticles = async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(30, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const category = sanitizeSearch(req.query.category);
  const search = sanitizeSearch(req.query.search);
  const sort = req.query.sort === "popular" ? { viewCount: -1, publishedAt: -1 }
    : req.query.sort === "readingTime" ? { readingTime: 1, publishedAt: -1 }
      : { publishedAt: -1 };
  const previewEnabled = process.env.NODE_ENV !== "production" && req.query.preview === "1";
  const filter = previewEnabled ? {} : { ...publishedFilter };
  if (category && category.toLowerCase() !== "all") filter.category = category;
  if (search) {
    const pattern = escapeRegex(search);
    filter.$or = [
      { "title.en": { $regex: pattern, $options: "i" } },
      { "title.hi": { $regex: pattern, $options: "i" } },
      { "summary.en": { $regex: pattern, $options: "i" } },
      { "summary.hi": { $regex: pattern, $options: "i" } },
      { tags: { $regex: pattern, $options: "i" } },
      { "keywords.en": { $regex: pattern, $options: "i" } },
      { "keywords.hi": { $regex: pattern, $options: "i" } },
      { "keywords.hinglish": { $regex: pattern, $options: "i" } },
    ];
  }
  const [items, total] = await Promise.all([
    HealthArticle.find(filter).select(publicProjection).populate(reviewerPopulate).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
    HealthArticle.countDocuments(filter),
  ]);
  res.json({ data: await attachReviewerDetails(items), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};

const categories = async (_req, res) => {
  const rows = await HealthArticle.aggregate([
    { $match: publishedFilter },
    { $group: { _id: "$category", count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);
  res.json({ data: rows.map((row) => ({ name: row._id, count: row.count })) });
};

const featured = async (_req, res) => {
  const items = await HealthArticle.find({ ...publishedFilter, featured: true })
    .select(publicProjection).sort({ publishedAt: -1 }).limit(6).lean();
  res.json({ data: items });
};

const popular = async (_req, res) => {
  const items = await HealthArticle.find(publishedFilter)
    .select(publicProjection).sort({ viewCount: -1, publishedAt: -1 }).limit(6).lean();
  res.json({ data: items });
};

const searchArticles = async (req, res) => listArticles(req, res);

const getArticle = async (req, res) => {
  const previewEnabled = process.env.NODE_ENV !== "production" && req.query.preview === "1";
  const filter = previewEnabled ? {} : publishedFilter;
  const article = await HealthArticle.findOneAndUpdate(
    { slug: req.params.slug.toLowerCase(), ...filter },
    { $inc: { viewCount: 1 } },
    { new: true, projection: publicProjection }
  ).populate(reviewerPopulate).lean();
  if (!article) return res.status(404).json({ message: "Article not found" });
  res.json({ data: (await attachReviewerDetails(article))[0] });
};

const relatedArticles = async (req, res) => {
  const previewEnabled = process.env.NODE_ENV !== "production" && req.query.preview === "1";
  const filter = previewEnabled ? {} : publishedFilter;
  const article = await HealthArticle.findOne({ slug: req.params.slug.toLowerCase(), ...filter }).select("_id category").lean();
  if (!article) return res.status(404).json({ message: "Article not found" });
  const items = await HealthArticle.find({ ...filter, category: article.category, _id: { $ne: article._id } })
    .select(publicProjection).sort({ publishedAt: -1 }).limit(6).lean();
  res.json({ data: items });
};

const getBookmarks = async (req, res) => {
  const bookmarks = await HealthBookmark.find({ userId: req.user.userId })
    .populate({ path: "articleId", match: publishedFilter, select: publicProjection })
    .sort({ createdAt: -1 }).lean();
  res.json({ data: bookmarks.map((item) => item.articleId).filter(Boolean) });
};

const addBookmark = async (req, res) => {
  const article = await HealthArticle.findOne({ _id: req.params.id, ...publishedFilter }).select("_id").lean();
  if (!article) return res.status(404).json({ message: "Article not found" });
  await HealthBookmark.updateOne(
    { userId: req.user.userId, articleId: article._id },
    { $setOnInsert: { userId: req.user.userId, articleId: article._id } },
    { upsert: true }
  );
  res.status(201).json({ data: { articleId: article._id } });
};

const removeBookmark = async (req, res) => {
  await HealthBookmark.deleteOne({ userId: req.user.userId, articleId: req.params.id });
  res.status(204).send();
};

const createArticle = async (req, res) => {
  const article = await HealthArticle.create({
    ...pickEditableFields(req.body),
    publicationStatus: "draft",
    reviewedBy: null,
    reviewedAt: null,
    publishedAt: null,
    indexable: false,
  });
  res.status(201).json({ data: article });
};

const updateArticle = async (req, res) => {
  const article = await HealthArticle.findById(req.params.id);
  if (!article) return res.status(404).json({ message: "Article not found" });
  const updates = pickEditableFields(req.body);
  const changesClinicalContent = Object.keys(updates).some((field) => substantiveArticleFields.has(field));
  if (changesClinicalContent && ["approved", "published"].includes(article.publicationStatus)) {
    article.publicationStatus = "in_review";
    article.reviewedBy = null;
    article.reviewedAt = null;
    article.revisionRequest = { comments: "", requestedBy: null, requestedAt: null };
  }
  Object.assign(article, updates);
  await article.save();
  res.json({ data: article });
};

const submitReview = async (req, res) => {
  const article = await HealthArticle.findById(req.params.id);
  if (!article) return res.status(404).json({ message: "Article not found" });
  if (!["draft", "revision_requested"].includes(article.publicationStatus)) {
    return res.status(409).json({ message: "Only draft articles or requested revisions can be submitted for review" });
  }
  article.publicationStatus = "in_review";
  article.revisionRequest = { comments: "", requestedBy: null, requestedAt: null };
  await article.save();
  res.json({ data: article });
};

const approveArticle = async (req, res) => {
  const article = await HealthArticle.findById(req.params.id);
  if (!article) return res.status(404).json({ message: "Article not found" });
  if (article.publicationStatus !== "in_review") {
    return res.status(409).json({ message: "Only articles awaiting clinical review can be approved" });
  }
  const [reviewer, doctor] = await Promise.all([
    User.findById(req.user.userId)
      .select("name role professionalProfile.qualification professionalProfile.specialization doctorVerification.status").lean(),
    Doctor.findOne({ userId: req.user.userId }).select("qualifications").lean(),
  ]);
  const qualifications = normalizeQualifications([
    reviewer?.professionalProfile?.qualification,
    ...(doctor?.qualifications || []),
  ]);
  if (!reviewer?.name || !qualifications.length) {
    return res.status(409).json({ message: "Add the doctor's real name and professional qualification before approving an article" });
  }
  article.publicationStatus = "approved";
  article.reviewedBy = req.user.userId;
  article.reviewedAt = new Date();
  await article.save();
  res.json({ data: article });
};

const requestChanges = async (req, res) => {
  const comments = String(req.body.comments || "").trim();
  if (!comments) return res.status(400).json({ message: "comments are required" });
  const article = await HealthArticle.findById(req.params.id);
  if (!article) return res.status(404).json({ message: "Article not found" });
  if (article.publicationStatus !== "in_review") {
    return res.status(409).json({ message: "Only articles awaiting clinical review can request changes" });
  }
  article.publicationStatus = "revision_requested";
  article.revisionRequest = { comments, requestedBy: req.user.userId, requestedAt: new Date() };
  await article.save();
  res.json({ data: article });
};

const publishArticle = async (req, res) => {
  const article = await HealthArticle.findById(req.params.id);
  if (!article) return res.status(404).json({ message: "Article not found" });
  if (article.publicationStatus !== "approved" || !article.reviewedBy) {
    return res.status(409).json({ message: "The article must be clinically approved before publication" });
  }
  article.publicationStatus = "published";
  article.publishedAt = article.publishedAt || new Date();
  article.indexable = true;
  await article.save();
  res.json({ data: article });
};

const archiveArticle = async (req, res) => {
  const article = await HealthArticle.findByIdAndUpdate(req.params.id, { publicationStatus: "archived", indexable: false }, { new: true, runValidators: true });
  if (!article) return res.status(404).json({ message: "Article not found" });
  res.json({ data: article });
};

const pendingReviews = async (_req, res) => {
  const items = await HealthArticle.find({ publicationStatus: "in_review" })
    .select(publicProjection).sort({ updatedAt: -1 }).lean();
  res.json({ data: items });
};

const listManagedArticles = async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const statuses = ["draft", "in_review", "revision_requested", "approved", "published", "archived"];
  const status = String(req.query.status || "").toLowerCase();
  if (status && status !== "all" && !statuses.includes(status)) {
    return res.status(400).json({ message: "Invalid article publication status" });
  }
  const filter = status && status !== "all" ? { publicationStatus: status } : {};
  const [items, total] = await Promise.all([
    HealthArticle.find(filter)
      .select(`${publicProjection} revisionRequest reviewDueAt`)
      .populate(reviewerPopulate)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    HealthArticle.countDocuments(filter),
  ]);
  res.json({ data: await attachReviewerDetails(items), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};

const sitemap = async (_req, res) => {
  const baseUrl = (process.env.PUBLIC_SITE_URL || process.env.FRONTEND_URL || "").replace(/\/$/, "");
  if (!baseUrl) return res.status(503).send("PUBLIC_SITE_URL is not configured");
  const articles = await HealthArticle.find({ publicationStatus: "published", indexable: true })
    .select("slug updatedAt publishedAt").lean();
  const urls = [
    `${baseUrl}/`,
    `${baseUrl}/health-library`,
    `${baseUrl}/en/health-library`,
    `${baseUrl}/hi/health-library`,
  ];
  for (const article of articles) {
    const lastmod = article.updatedAt || article.publishedAt;
    const suffix = lastmod ? `\n    <lastmod>${new Date(lastmod).toISOString()}</lastmod>` : "";
    urls.push(`${baseUrl}/en/health-library/${encodeURIComponent(article.slug)}${suffix ? `|${suffix}` : ""}`);
    urls.push(`${baseUrl}/hi/health-library/${encodeURIComponent(article.slug)}${suffix ? `|${suffix}` : ""}`);
  }
  const entries = urls.map((entry) => {
    const [url, lastmodLine] = entry.split("|");
    return `  <url>\n    <loc>${url}</loc>${lastmodLine ? `\n${lastmodLine}` : ""}\n  </url>`;
  }).join("\n");
  res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`);
};

const robots = (_req, res) => {
  const baseUrl = (process.env.PUBLIC_SITE_URL || process.env.FRONTEND_URL || "").replace(/\/$/, "");
  const sitemapLine = baseUrl ? `Sitemap: ${baseUrl}/sitemap.xml` : "";
  res.type("text/plain").send(`User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /doctor-dashboard\nDisallow: /profile/\nDisallow: /dashboard\n${sitemapLine}\n`);
};

module.exports = {
  listArticles, categories, featured, popular, searchArticles, getArticle, relatedArticles,
  getBookmarks, addBookmark, removeBookmark, createArticle, updateArticle, submitReview,
  approveArticle, requestChanges, publishArticle, archiveArticle, pendingReviews,
  listManagedArticles, sitemap, robots,
};
