import { apiRequest } from "../api";

export const getLibraryArticles = (params = {}) => {
  const search = new URLSearchParams();
  if (import.meta.env.DEV) search.set("preview", "1");
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  });
  return apiRequest(`/api/library${search.size ? `?${search}` : ""}`);
};

export const getLibraryCategories = () => apiRequest("/api/library/categories");
export const getFeaturedArticles = () => apiRequest("/api/library/featured");
export const getPopularArticles = () => apiRequest("/api/library/popular");
export const getArticle = (slug) => apiRequest(`/api/library/${encodeURIComponent(slug)}${import.meta.env.DEV ? "?preview=1" : ""}`);
export const getRelatedArticles = (slug) => apiRequest(`/api/library/${encodeURIComponent(slug)}/related${import.meta.env.DEV ? "?preview=1" : ""}`);
export const getBookmarks = () => apiRequest("/api/library/bookmarks");
export const addBookmark = (articleId) => apiRequest(`/api/library/${articleId}/bookmark`, { method: "POST" });
export const removeBookmark = (articleId) => apiRequest(`/api/library/${articleId}/bookmark`, { method: "DELETE" });
