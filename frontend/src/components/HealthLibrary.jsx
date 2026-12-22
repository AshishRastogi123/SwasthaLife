import { useMemo, useState } from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import "./CarePages.css";

const articles = [
  {
    id: "heart-health",
    category: "Heart health",
    title: { en: "Everyday habits for heart health", hi: "हृदय स्वास्थ्य के लिए रोज़मर्रा की आदतें" },
    summary: {
      en: "Regular movement, balanced meals, avoiding tobacco, and routine check-ups can support heart health. Ask a clinician what is right for your circumstances.",
      hi: "नियमित शारीरिक गतिविधि, संतुलित भोजन, तंबाकू से दूरी और नियमित जांच हृदय स्वास्थ्य में सहायक हो सकते हैं। अपनी स्थिति के अनुसार सलाह के लिए डॉक्टर से बात करें।",
    },
  },
  {
    id: "blood-pressure",
    category: "Heart health",
    title: { en: "Understanding blood pressure checks", hi: "ब्लड प्रेशर जांच को समझें" },
    summary: {
      en: "A single reading may not represent your usual blood pressure. Follow the measuring instructions and discuss repeated high or low readings with a qualified healthcare professional.",
      hi: "एक बार की रीडिंग आपके सामान्य ब्लड प्रेशर को नहीं दर्शा सकती। जांच के निर्देशों का पालन करें और बार-बार असामान्य रीडिंग आने पर स्वास्थ्य विशेषज्ञ से सलाह लें।",
    },
  },
  {
    id: "preventive-care",
    category: "Preventive care",
    title: { en: "Preparing for a preventive health visit", hi: "निवारक स्वास्थ्य जांच की तैयारी" },
    summary: {
      en: "Bring a list of medicines, allergies, and questions. Screening recommendations depend on age, health history, and local guidance, so confirm the right schedule with your doctor.",
      hi: "अपनी दवाओं, एलर्जी और सवालों की सूची साथ रखें। जांच की सलाह उम्र, स्वास्थ्य इतिहास और स्थानीय दिशानिर्देशों पर निर्भर करती है; सही समय-सारणी डॉक्टर से पुष्टि करें।",
    },
  },
  {
    id: "sleep",
    category: "Wellbeing",
    title: { en: "Building a regular sleep routine", hi: "नियमित नींद की दिनचर्या बनाएं" },
    summary: {
      en: "A consistent sleep and wake schedule and a calm bedtime routine may help with sleep. Seek medical advice if sleep problems persist or affect daily life.",
      hi: "सोने-जागने का नियमित समय और शांत दिनचर्या नींद में मदद कर सकती है। यदि नींद की समस्या बनी रहे या रोज़मर्रा के काम प्रभावित हों, तो चिकित्सा सलाह लें।",
    },
  },
];

const categories = ["All", ...new Set(articles.map((article) => article.category))];
const categoryLabels = {
  "Heart health": "हृदय स्वास्थ्य",
  "Preventive care": "निवारक देखभाल",
  Wellbeing: "स्वस्थ जीवन",
};

export default function HealthLibrary() {
  const [language, setLanguage] = useState("en");
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const visibleArticles = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return articles.filter((article) => {
      const matchesCategory = category === "All" || article.category === category;
      const localizedCategory = language === "hi" ? categoryLabels[article.category] : "";
      const matchesSearch = !query || `${article.title[language]} ${article.summary[language]} ${article.category} ${localizedCategory}`
        .toLocaleLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [category, language, search]);

  return (
    <>
      <Navbar />
      <main className="care-page container" aria-labelledby="library-title">
        <header className="care-page__header">
          <div>
            <p className="care-page__eyebrow">{language === "hi" ? "जानें और स्वस्थ रहें" : "LEARN & CARE"}</p>
            <h1 id="library-title">{language === "hi" ? "स्वास्थ्य लाइब्रेरी" : "Health library"}</h1>
            <p>{language === "hi" ? "अंग्रेज़ी और हिंदी में स्पष्ट, उपयोगी स्वास्थ्य जानकारी।" : "Clear, practical health information in English and Hindi."}</p>
          </div>
          <div className="library-language" role="group" aria-label={language === "hi" ? "भाषा चुनें" : "Choose language"}>
            <button type="button" className={language === "en" ? "is-selected" : ""} aria-pressed={language === "en"} onClick={() => setLanguage("en")}>English</button>
            <button type="button" className={language === "hi" ? "is-selected" : ""} aria-pressed={language === "hi"} onClick={() => setLanguage("hi")}>हिन्दी</button>
          </div>
        </header>

        <div className="library-controls">
          <label className="care-search">
            <span className="visually-hidden">{language === "hi" ? "स्वास्थ्य जानकारी खोजें" : "Search health information"}</span>
            <i className="bi bi-search" aria-hidden="true" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={language === "hi" ? "स्वास्थ्य जानकारी खोजें" : "Search health information"} />
          </label>
          <div className="library-categories" aria-label={language === "hi" ? "श्रेणी के अनुसार छांटें" : "Filter by category"}>
            {categories.map((item) => (
              <button type="button" key={item} className={category === item ? "is-selected" : ""} aria-pressed={category === item} onClick={() => setCategory(item)}>
                {item === "All" ? (language === "hi" ? "सभी" : "All") : language === "hi" ? categoryLabels[item] : item}
              </button>
            ))}
          </div>
        </div>

        {visibleArticles.length === 0 ? (
          <div className="care-state">
            <i className="bi bi-search" aria-hidden="true" />
            <h2>{language === "hi" ? "कोई लेख नहीं मिला" : "No articles found"}</h2>
            <p>{language === "hi" ? "दूसरे शब्द या श्रेणी से खोजें।" : "Try another search term or category."}</p>
          </div>
        ) : (
          <div className="care-grid care-grid--library">
            {visibleArticles.map((article) => (
              <article className="care-card library-card" key={article.id} lang={language === "hi" ? "hi" : "en"}>
                <span className="library-card__category">{language === "hi" ? categoryLabels[article.category] : article.category}</span>
                <h2>{article.title[language]}</h2>
                <p>{article.summary[language]}</p>
                <div className="library-review-note">
                  <i className="bi bi-shield-check" aria-hidden="true" />
                  <span>{language === "hi"
                    ? "चिकित्सकीय समीक्षा की तारीख उपलब्ध नहीं है।"
                    : "Clinical reviewer and review date have not been provided."}</span>
                </div>
              </article>
            ))}
          </div>
        )}
        <aside className="library-disclaimer" role="note" aria-label={language === "hi" ? "स्वास्थ्य जानकारी की सावधानी" : "Health information disclaimer"}>
          <p className="mb-1">{language === "hi"
            ? "यह सामान्य स्वास्थ्य जानकारी है, निदान या व्यक्तिगत चिकित्सा सलाह नहीं। अपने स्वास्थ्य के बारे में योग्य स्वास्थ्य विशेषज्ञ से सलाह लें।"
            : "This is general health information, not a diagnosis or personal medical advice. Consult a qualified healthcare professional about your health."}</p>
          <p className="mb-0">{language === "hi"
            ? "आपात स्थिति में तुरंत उचित आपातकालीन चिकित्सा सहायता लें।"
            : "For an emergency, seek appropriate emergency medical assistance."}</p>
        </aside>
      </main>
      <Footer />
    </>
  );
}
