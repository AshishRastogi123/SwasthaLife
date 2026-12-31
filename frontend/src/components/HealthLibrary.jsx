import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { useAuth } from "../auth/AuthContext";
import { getBookmarks, getLibraryArticles } from "../services/healthLibraryApi";
import { getHealthLibraryLanguage, localizeHealthLibraryPath } from "../utils/healthLibraryLanguage";
import "./HealthLibrary.css";
import "./CarePages.css";

const categoryMeta = {
  "Heart Health": { hi: "हृदय स्वास्थ्य", icon: "bi-heart-pulse" },
  "Diabetes": { hi: "मधुमेह", icon: "bi-droplet" },
  "Mental Health": { hi: "मानसिक स्वास्थ्य", icon: "bi-emoji-smile" },
  "Nutrition & Diet": { hi: "पोषण और आहार", icon: "bi-apple" },
  "Women's Health": { hi: "महिला स्वास्थ्य", icon: "bi-person-hearts" },
  "Child Health": { hi: "बाल स्वास्थ्य", icon: "bi-balloon" },
  "Common Diseases": { hi: "सामान्य बीमारियाँ", icon: "bi-bandaid" },
  "First Aid": { hi: "प्राथमिक उपचार", icon: "bi-bag-heart" },
  "Fitness & Yoga": { hi: "व्यायाम और योग", icon: "bi-person-walking" },
  "Sleep & Lifestyle": { hi: "नींद और जीवनशैली", icon: "bi-moon-stars" },
  "Preventive Care": { hi: "निवारक स्वास्थ्य देखभाल", icon: "bi-shield-check" },
};

export default function HealthLibrary() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const initialLanguage = getHealthLibraryLanguage(
    location.pathname,
    localStorage.getItem("swasthalife-language") || "en"
  );
  const [language, setLanguage] = useState(initialLanguage);
  const [category, setCategory] = useState("All");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [articles, setArticles] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savedIds, setSavedIds] = useState([]);
  const [showSaved, setShowSaved] = useState(false);
  const searchTimer = useRef(null);

  useEffect(() => {
    const routeLanguage = getHealthLibraryLanguage(location.pathname, "");
    if (routeLanguage && routeLanguage !== language) setLanguage(routeLanguage);
    if (!routeLanguage && localStorage.getItem("swasthalife-language") === "hi") {
      navigate(localizeHealthLibraryPath(location.pathname, "hi"), { replace: true });
    }
  }, [language, location.pathname, navigate]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const enTitle = "Health Library";
    const hiTitle = "स्वास्थ्य लाइब्रेरी";
    document.title = `${language === "hi" ? hiTitle : enTitle} | SwasthaLife`;
    const description = language === "hi"
      ? "हिंदी और अंग्रेज़ी में विश्वसनीय स्वास्थ्य जानकारी खोजें।"
      : "Browse practical health information and educational articles in English and Hindi.";
    let meta = document.head.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }
    meta.content = description;
  }, [language]);

  useEffect(() => {
    searchTimer.current = window.setTimeout(() => setSearch(searchInput), 300);
    return () => window.clearTimeout(searchTimer.current);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    getLibraryArticles({ page: pagination.page, limit: 12, category, search, sort: "latest" }).then((library) => {
      setArticles(library.data || []);
      setPagination(library.pagination || { page: 1, pages: 1, total: 0 });
    }).catch((requestError) => {
      if (requestError.name !== "AbortError") setError(requestError.message);
    }).finally(() => setLoading(false));
    return () => controller.abort();
  }, [category, search, pagination.page]);

  useEffect(() => {
    if (!isAuthenticated) return;
    getBookmarks().then((result) => setSavedIds((result.data || []).map((item) => item._id))).catch(() => {});
  }, [isAuthenticated]);

  const visibleArticles = useMemo(
    () => showSaved ? articles.filter((article) => savedIds.includes(article._id)) : articles,
    [articles, savedIds, showSaved]
  );

  const switchLanguage = (nextLanguage) => {
    setLanguage(nextLanguage);
    localStorage.setItem("swasthalife-language", nextLanguage);
    navigate(localizeHealthLibraryPath(location.pathname, nextLanguage));
  };

  const clearFilters = () => {
    setCategory("All");
    setSearch("");
    setSearchInput("");
    setShowSaved(false);
  };

  return (
    <>
      <Navbar />
      <main className="health-library-page" lang={language}>
        <section className="health-library-hero">
          <div className="container health-library-hero__inner">
            <div>
              <p className="health-library-hero__eyebrow">{language === "hi" ? "विश्वसनीय स्वास्थ्य शिक्षा" : "TRUSTED HEALTH EDUCATION"}</p>
              <h1>{language === "hi" ? "आपका स्वास्थ्य, आपकी जानकारी" : "Your Health, Your Knowledge"}</h1>
              <p className="health-library-hero__subtitle">
                {language === "hi" ? "आसान हिंदी और अंग्रेज़ी में विश्वसनीय स्वास्थ्य जानकारी खोजें।" : "Discover clear, practical health information in English and Hindi."}
              </p>
              <div className="health-library-search">
                <i className="bi bi-search" aria-hidden="true" />
                <label className="visually-hidden" htmlFor="library-search">{language === "hi" ? "स्वास्थ्य विषय खोजें" : "Search health topics"}</label>
                <input
                  id="library-search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder={language === "hi" ? "जैसे मधुमेह, शुगर या मधुमेह का लेख" : "Search diabetes, heart health, stress..."}
                />
                {searchInput && (
                  <button type="button" onClick={() => setSearchInput("")} aria-label={language === "hi" ? "खोज साफ़ करें" : "Clear search"}>
                    <i className="bi bi-x-lg" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            <div className="health-library-language" role="group" aria-label={language === "hi" ? "भाषा चुनें" : "Choose language"}>
              <button type="button" className={language === "en" ? "is-active" : ""} aria-pressed={language === "en"} onClick={() => switchLanguage("en")}>English</button>
              <button type="button" className={language === "hi" ? "is-active" : ""} aria-pressed={language === "hi"} onClick={() => switchLanguage("hi")}>हिन्दी</button>
            </div>
          </div>
        </section>

        <div className="container health-library-content">
          <section aria-labelledby="category-heading">
            <div className="health-library-section-heading">
              <div>
                <p>{language === "hi" ? "विषय अनुसार देखें" : "EXPLORE TOPICS"}</p>
                <h2 id="category-heading">{language === "hi" ? "श्रेणी के अनुसार खोजें" : "Browse by Category"}</h2>
              </div>
            </div>
            <div className="health-library-categories">
              <button type="button" className={category === "All" ? "is-active" : ""} aria-pressed={category === "All"} onClick={() => setCategory("All")}>
                <i className="bi bi-grid" aria-hidden="true" />
                <span>{language === "hi" ? "सभी" : "All"}</span>
              </button>
              {Object.entries(categoryMeta).map(([name, meta]) => (
                <button type="button" key={name} className={category === name ? "is-active" : ""} aria-pressed={category === name} onClick={() => setCategory(name)}>
                  <i className={`bi ${meta.icon}`} aria-hidden="true" />
                  <span>{language === "hi" ? meta.hi : name}</span>
                </button>
              ))}
            </div>
          </section>

          <section aria-labelledby="articles-heading">
            <div className="health-library-section-heading health-library-results-heading">
              <div>
                <p>{language === "hi" ? "सीखें और समझें" : "READ & UNDERSTAND"}</p>
                <h2 id="articles-heading">{language === "hi" ? "सभी लेख" : "Explore Articles"}</h2>
              </div>
              <div className="health-library-result-actions">
                {isAuthenticated && (
                  <button type="button" className={showSaved ? "is-active" : ""} aria-pressed={showSaved} onClick={() => setShowSaved((value) => !value)}>
                    <i className="bi bi-bookmark" aria-hidden="true" /> {language === "hi" ? "सहेजे गए" : "Saved"}
                  </button>
                )}
                {(category !== "All" || search || showSaved) && (
                  <button type="button" onClick={clearFilters}>{language === "hi" ? "फिल्टर हटाएँ" : "Clear filters"}</button>
                )}
              </div>
            </div>

            <p className="health-library-result-count" aria-live="polite">
              {language === "hi" ? `${pagination.total} लेख मिले` : `${pagination.total} articles found`}
            </p>

            {loading ? (
              <div className="health-library-grid" aria-label={language === "hi" ? "लेख लोड हो रहे हैं" : "Loading articles"}>
                {[1, 2, 3].map((item) => <div className="health-library-card health-library-card--skeleton" key={item}><span /><span /><span /></div>)}
              </div>
            ) : error ? (
              <div className="care-state care-state--error" role="alert">
                <i className="bi bi-wifi-off" aria-hidden="true" />
                <p>{error}</p>
                <button type="button" className="btn btn-primary" onClick={() => setSearch((value) => `${value}`)}>{language === "hi" ? "फिर कोशिश करें" : "Try again"}</button>
              </div>
            ) : visibleArticles.length === 0 ? (
              <div className="care-state">
                <i className="bi bi-search" aria-hidden="true" />
                <h2>{language === "hi" ? "कोई लेख नहीं मिला" : "No articles found"}</h2>
                <p>{language === "hi" ? "दूसरे शब्द या श्रेणी से खोजें।" : "Try another search term or category."}</p>
              </div>
            ) : (
              <div className="health-library-grid">
                {visibleArticles.map((article) => (
                  <article className="health-library-card" key={article._id}>
                    <div className="health-library-card__category">
                      <i className={`bi ${categoryMeta[article.category]?.icon || "bi-heart-pulse"}`} aria-hidden="true" />
                      {language === "hi" ? categoryMeta[article.category]?.hi || article.category : article.category}
                    </div>
                    <h3>{article.title?.[language] || article.title?.en}</h3>
                    <p>{article.summary?.[language] || article.summary?.en}</p>
                    <div className="health-library-card__meta">
                      <span><i className="bi bi-clock" aria-hidden="true" /> {article.readingTime || 2} {language === "hi" ? "मिनट" : "min"}</span>
                      {article.reviewer?.name && (
                        <span className="health-library-reviewer">
                          <i className="bi bi-shield-check" aria-hidden="true" />
                          {language === "hi" ? "समीक्षक" : "Reviewed by"} {article.reviewer.name}
                          {article.reviewer.qualifications?.length
                            ? ` · ${article.reviewer.qualifications.join(", ")}`
                            : language === "hi" ? " · योग्यता उपलब्ध नहीं" : " · Qualification not provided"}
                          {article.reviewedAt
                            ? ` · ${new Date(article.reviewedAt).toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN")}`
                            : ""}
                        </span>
                      )}
                    </div>
                    <Link className="health-library-card__link" to={`${language === "en" ? "/en" : "/hi"}/health-library/${article.slug}`}>
                      {language === "hi" ? "पूरा लेख पढ़ें" : "Read article"} <i className="bi bi-arrow-right" aria-hidden="true" />
                    </Link>
                  </article>
                ))}
              </div>
            )}
            {pagination.pages > 1 && (
              <nav className="health-library-pagination" aria-label={language === "hi" ? "लेख पृष्ठ" : "Article pages"}>
                <button type="button" disabled={pagination.page <= 1} onClick={() => setPagination((value) => ({ ...value, page: value.page - 1 }))}>{language === "hi" ? "पिछला" : "Previous"}</button>
                <span>{pagination.page} / {pagination.pages}</span>
                <button type="button" disabled={pagination.page >= pagination.pages} onClick={() => setPagination((value) => ({ ...value, page: value.page + 1 }))}>{language === "hi" ? "अगला" : "Next"}</button>
              </nav>
            )}
          </section>

          <aside className="library-disclaimer" role="note">
            <i className="bi bi-info-circle" aria-hidden="true" />
            <div>
              <strong>{language === "hi" ? "महत्वपूर्ण जानकारी" : "Important information"}</strong>
              <p>{language === "hi"
                ? "यह लेख सामान्य शैक्षिक जानकारी देते हैं और पेशेवर चिकित्सा सलाह, निदान या उपचार का विकल्प नहीं हैं।"
                : "These articles provide general educational information and do not replace professional medical advice, diagnosis, or treatment."}</p>
            </div>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
