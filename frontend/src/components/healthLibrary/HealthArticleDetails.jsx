import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import Navbar from "../Navbar";
import Footer from "../Footer";
import { useAuth } from "../../auth/AuthContext";
import useSpeechSynthesis from "../../hooks/useSpeechSynthesis";
import { addBookmark, getArticle, getRelatedArticles, removeBookmark } from "../../services/healthLibraryApi";
import { getHealthLibraryLanguage, localizeHealthLibraryPath } from "../../utils/healthLibraryLanguage";
import "../HealthLibrary.css";

export default function HealthArticleDetails() {
  const { slug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [article, setArticle] = useState(null);
  const [related, setRelated] = useState([]);
  const [language, setLanguage] = useState(() => getHealthLibraryLanguage(
    location.pathname,
    localStorage.getItem("swasthalife-language") || "en"
  ));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [fontScale, setFontScale] = useState(1);
  const [progress, setProgress] = useState(0);
  const speech = useSpeechSynthesis();
  const stopSpeech = speech.stop;

  useEffect(() => {
    const routeLanguage = getHealthLibraryLanguage(location.pathname, "");
    if (routeLanguage && routeLanguage !== language) setLanguage(routeLanguage);
    if (!routeLanguage && localStorage.getItem("swasthalife-language") === "hi") {
      navigate(localizeHealthLibraryPath(location.pathname, "hi"), { replace: true });
    }
  }, [language, location.pathname, navigate]);

  const switchLanguage = (nextLanguage) => {
    setLanguage(nextLanguage);
    localStorage.setItem("swasthalife-language", nextLanguage);
    navigate(localizeHealthLibraryPath(location.pathname, nextLanguage));
  };

  useEffect(() => {
    if (!article) return;
    const origin = window.location.origin;
    const title = article.seoTitle?.[language] || article.title?.[language] || article.title?.en;
    const description = article.metaDescription?.[language] || article.summary?.[language] || article.summary?.en || "";
    const canonical = `${origin}/${language}/health-library/${article.slug}`;
    document.title = `${title} | SwasthaLife`;
    const setMeta = (name, content, property = false) => {
      if (!content) return;
      const selector = property ? `meta[property="${name}"]` : `meta[name="${name}"]`;
      let element = document.head.querySelector(selector);
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(property ? "property" : "name", name);
        document.head.appendChild(element);
      }
      element.setAttribute("content", content);
    };
    setMeta("description", description);
    setMeta("robots", article.indexable === false ? "noindex, nofollow" : "index, follow");
    setMeta("og:title", title, true);
    setMeta("og:description", description, true);
    setMeta("og:url", canonical, true);
    setMeta("og:locale", language === "hi" ? "hi_IN" : "en_IN", true);
    setMeta("twitter:card", "summary_large_image");
    let canonicalLink = document.head.querySelector('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement("link");
      canonicalLink.rel = "canonical";
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonical;
    ["en", "hi"].forEach((locale) => {
      let link = document.head.querySelector(`link[hreflang="${locale}"]`);
      if (!link) {
        link = document.createElement("link");
        link.setAttribute("hreflang", locale);
        link.rel = "alternate";
        document.head.appendChild(link);
      }
      link.href = `${origin}/${locale}/health-library/${article.slug}`;
    });
    const safeJson = (value) => JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
    const existing = document.head.querySelector('script[data-health-article-schema]');
    if (existing) existing.remove();
    const schema = document.createElement("script");
    schema.type = "application/ld+json";
    schema.setAttribute("data-health-article-schema", "true");
    schema.textContent = safeJson({
      "@context": "https://schema.org",
      "@type": ["MedicalWebPage", "Article"],
      headline: title,
      description,
      inLanguage: language === "hi" ? "hi-IN" : "en-IN",
      datePublished: article.publishedAt,
      dateModified: article.updatedAt,
      mainEntityOfPage: canonical,
      isAccessibleForFree: true,
      articleSection: article.category,
    });
    document.head.appendChild(schema);
  }, [article, language]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    Promise.all([getArticle(slug), getRelatedArticles(slug)])
      .then(([articleResult, relatedResult]) => {
        setArticle(articleResult.data);
        setRelated(relatedResult.data || []);
        setError("");
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
    return () => { controller.abort(); stopSpeech(); };
  }, [slug, stopSpeech]);

  useEffect(() => {
    const updateProgress = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(scrollable > 0 ? Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)) : 0);
    };
    window.addEventListener("scroll", updateProgress, { passive: true });
    updateProgress();
    return () => window.removeEventListener("scroll", updateProgress);
  }, [article]);

  useEffect(() => {
    stopSpeech();
  }, [language, stopSpeech]);

  const toggleBookmark = async () => {
    if (!isAuthenticated) {
      toast.info(language === "hi" ? "बुकमार्क करने के लिए साइन इन करें।" : "Sign in to save this article.");
      return;
    }
    try {
      if (saved) await removeBookmark(article._id);
      else await addBookmark(article._id);
      setSaved((value) => !value);
      toast.success(saved
        ? (language === "hi" ? "सहेजा हुआ लेख हटाया गया।" : "Article removed from saved items.")
        : (language === "hi" ? "लेख सहेजा गया।" : "Article saved."));
    } catch (requestError) {
      toast.error(requestError.message);
    }
  };

  const shareArticle = async () => {
    const shareData = { title: article.title?.[language], text: article.summary?.[language], url: window.location.href };
    try {
      if (navigator.share) await navigator.share(shareData);
      else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success(language === "hi" ? "लेख का लिंक कॉपी हो गया।" : "Article link copied.");
      }
    } catch (requestError) {
      if (requestError.name !== "AbortError") toast.error(language === "hi" ? "लेख साझा नहीं हो सका।" : "Could not share the article.");
    }
  };

  const listen = () => {
    const sections = article.contentSections || [];
    const text = [article.title?.[language], article.summary?.[language], ...sections.map((section) => `${section.title?.[language] || ""}. ${section.body?.[language] || ""}`)].join(". ");
    if (speech.status === "paused") speech.resume();
    else if (speech.status === "playing") speech.pause();
    else speech.speak(text, language);
  };

  if (loading) return <><Navbar /><main className="health-article-page container" role="status">Loading article…</main><Footer /></>;
  if (error || !article) return <><Navbar /><main className="health-article-page container"><h1>{language === "hi" ? "लेख उपलब्ध नहीं है" : "Article unavailable"}</h1><p role="alert">{error}</p><Link to={`/${language}/health-library`}>{language === "hi" ? "लाइब्रेरी पर जाएँ" : "Return to library"}</Link></main><Footer /></>;

  return (
    <>
      <div className="health-reading-progress" style={{ width: `${progress}%` }} aria-hidden="true" />
      <Navbar />
      <main className="health-article-page" lang={language}>
        <div className="container">
          <nav className="health-breadcrumb" aria-label={language === "hi" ? "पथ" : "Breadcrumb"}>
            <Link to={`/${language}/health-library`}>{language === "hi" ? "स्वास्थ्य लाइब्रेरी" : "Health Library"}</Link>
            <i className="bi bi-chevron-right" aria-hidden="true" />
            <span>{article.category}</span>
          </nav>
          <header className="health-article-header">
            <span className="health-article-category">{article.category}</span>
            <h1>{article.title?.[language] || article.title?.en}</h1>
            <p>{article.summary?.[language] || article.summary?.en}</p>
            <div className="health-article-meta">
              <span><i className="bi bi-clock" aria-hidden="true" /> {article.readingTime || 2} {language === "hi" ? "मिनट" : "min read"}</span>
              {article.publishedAt && <span><i className="bi bi-calendar3" aria-hidden="true" /> {new Date(article.publishedAt).toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN")}</span>}
                  {article.reviewer?.name && (
                    <span className="health-article-reviewer">
                      <i className="bi bi-shield-check" aria-hidden="true" />
                      <span>
                        {language === "hi" ? "चिकित्सकीय समीक्षक" : "Clinically reviewed by"} <strong>{article.reviewer.name}</strong>
                        {article.reviewer.qualifications?.length
                          ? ` · ${article.reviewer.qualifications.join(", ")}`
                          : language === "hi" ? " · योग्यता उपलब्ध नहीं" : " · Qualification not provided"}
                        {article.reviewedAt
                          ? ` · ${language === "hi" ? "समीक्षा तिथि" : "Reviewed"} ${new Date(article.reviewedAt).toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN")}`
                          : ""}
                      </span>
                    </span>
                  )}
            </div>
          </header>
          <div className="health-article-controls" aria-label={language === "hi" ? "पठन उपकरण" : "Reading tools"}>
            <button type="button" onClick={toggleBookmark} aria-pressed={saved}><i className={`bi ${saved ? "bi-bookmark-fill" : "bi-bookmark"}`} aria-hidden="true" /> {saved ? (language === "hi" ? "सहेजा गया" : "Saved") : (language === "hi" ? "सहेजें" : "Save")}</button>
            <button type="button" onClick={shareArticle}><i className="bi bi-share" aria-hidden="true" /> {language === "hi" ? "साझा करें" : "Share"}</button>
            <button type="button" onClick={listen}><i className="bi bi-volume-up" aria-hidden="true" /> {speech.status === "paused" ? (language === "hi" ? "जारी रखें" : "Resume") : speech.status === "playing" ? (language === "hi" ? "रोकें" : "Pause") : (language === "hi" ? "सुनें" : "Listen")}</button>
            {speech.status !== "idle" && <button type="button" onClick={speech.stop}><i className="bi bi-stop-fill" aria-hidden="true" /> {language === "hi" ? "बंद करें" : "Stop"}</button>}
            <label>
              {language === "hi" ? "गति" : "Speed"}
              <select value={speech.rate} onChange={(event) => speech.setRate(Number(event.target.value))}>
                <option value="0.75">0.75x</option><option value="1">1x</option><option value="1.25">1.25x</option>
              </select>
            </label>
            <div className="health-font-controls">
              <button type="button" onClick={() => setFontScale((value) => Math.max(0.9, value - 0.1))} aria-label={language === "hi" ? "फ़ॉन्ट छोटा करें" : "Decrease font size"}>A-</button>
              <button type="button" onClick={() => setFontScale((value) => Math.min(1.3, value + 0.1))} aria-label={language === "hi" ? "फ़ॉन्ट बड़ा करें" : "Increase font size"}>A+</button>
            </div>
            <div className="health-language-controls" role="group" aria-label="Article language">
              <button type="button" className={language === "en" ? "is-active" : ""} onClick={() => switchLanguage("en")}>EN</button>
              <button type="button" className={language === "hi" ? "is-active" : ""} onClick={() => switchLanguage("hi")}>हि</button>
            </div>
          </div>
          <div className="health-article-layout">
            <article className="health-article-body" style={{ "--article-font-scale": fontScale }}>
              {(article.contentSections || []).map((section) => (
                <section id={section.id} key={section.id}>
                  <h2>{section.title?.[language] || section.title?.en}</h2>
                  <p>{section.body?.[language] || section.body?.en}</p>
                </section>
              ))}
              {article.faqs?.length ? (
                <section id="frequently-asked-questions">
                  <h2>{language === "hi" ? "अक्सर पूछे जाने वाले प्रश्न" : "Frequently Asked Questions"}</h2>
                  {article.faqs.map((faq, index) => (
                    <details key={index}>
                      <summary>{faq.question?.[language] || faq.question?.en}</summary>
                      <p>{faq.answer?.[language] || faq.answer?.en}</p>
                    </details>
                  ))}
                </section>
              ) : null}
              {article.references?.length ? (
                <section id="references">
                  <h2>{language === "hi" ? "संदर्भ" : "References"}</h2>
                  <ul>{article.references.map((reference, index) => <li key={index}><a href={reference.url} target="_blank" rel="noopener noreferrer">{reference.title}</a></li>)}</ul>
                </section>
              ) : null}
            </article>
            <aside className="health-article-toc">
              <h2>{language === "hi" ? "इस लेख में" : "In this article"}</h2>
              {(article.contentSections || []).map((section) => (
                <a key={section.id} href={`#${section.id}`}>{section.title?.[language] || section.title?.en}</a>
              ))}
              {article.faqs?.length && <a href="#frequently-asked-questions">{language === "hi" ? "अक्सर पूछे जाने वाले प्रश्न" : "FAQs"}</a>}
              {article.references?.length && <a href="#references">{language === "hi" ? "संदर्भ" : "References"}</a>}
              <Link className="health-consult-button" to="/doctors">{language === "hi" ? "डॉक्टर से सलाह लें" : "Consult a doctor"}</Link>
            </aside>
          </div>
          {related.length > 0 && (
            <section className="health-related">
              <h2>{language === "hi" ? "संबंधित लेख" : "Related articles"}</h2>
              <div className="health-library-grid">
                {related.map((item) => (
                  <article className="health-library-card" key={item._id}>
                    <h3>{item.title?.[language] || item.title?.en}</h3>
                    <p>{item.summary?.[language] || item.summary?.en}</p>
                    <Link className="health-library-card__link" to={`/${language}/health-library/${item.slug}`}>{language === "hi" ? "लेख पढ़ें" : "Read article"} <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
