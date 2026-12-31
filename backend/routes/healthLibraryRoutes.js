const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const requireRole = require("../middleware/roleMiddleware");
const controller = require("../controllers/healthLibraryController");

const router = express.Router();

const publicRoutes = () => {
  router.get("/sitemap.xml", controller.sitemap);
  router.get("/robots.txt", controller.robots);
  router.get("/library/categories", controller.categories);
  router.get("/library/featured", controller.featured);
  router.get("/library/popular", controller.popular);
  router.get("/library/search", controller.searchArticles);
  router.get("/library/bookmarks", authMiddleware, requireRole("PATIENT", "ADMIN", "DOCTOR"), controller.getBookmarks);
  router.get("/library/reviews/pending", authMiddleware, requireRole("DOCTOR"), controller.pendingReviews);
  router.get("/library/admin", authMiddleware, requireRole("ADMIN"), controller.listManagedArticles);
  router.post("/library", authMiddleware, requireRole("ADMIN"), controller.createArticle);
  router.put("/library/:id", authMiddleware, requireRole("ADMIN"), controller.updateArticle);
  router.patch("/library/:id/submit-review", authMiddleware, requireRole("ADMIN"), controller.submitReview);
  router.patch("/library/:id/publish", authMiddleware, requireRole("ADMIN"), controller.publishArticle);
  router.patch("/library/:id/archive", authMiddleware, requireRole("ADMIN"), controller.archiveArticle);
  router.patch("/library/:id/approve", authMiddleware, requireRole("DOCTOR"), controller.approveArticle);
  router.patch("/library/:id/request-changes", authMiddleware, requireRole("DOCTOR"), controller.requestChanges);
  router.post("/library/:id/bookmark", authMiddleware, requireRole("PATIENT", "ADMIN", "DOCTOR"), controller.addBookmark);
  router.delete("/library/:id/bookmark", authMiddleware, requireRole("PATIENT", "ADMIN", "DOCTOR"), controller.removeBookmark);
  router.get("/library/:slug/related", controller.relatedArticles);
  router.get("/library/:slug", controller.getArticle);
  router.get("/library", controller.listArticles);
};

publicRoutes();

module.exports = router;
