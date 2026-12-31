const sanitizeSearch = (value) => String(value || "")
  .trim()
  .replace(/[^\p{L}\p{N}\s-]/gu, "")
  .slice(0, 100);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const publicProjection = "_id title slug category summary contentSections coverImage imageAlt tags keywords faqs references readingTime featured viewCount author reviewedBy reviewedAt publicationStatus publishedAt updatedAt seoTitle metaDescription socialImage indexable";

module.exports = { sanitizeSearch, escapeRegex, publicProjection };
