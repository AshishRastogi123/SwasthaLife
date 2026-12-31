import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "./Navbar";
import Hero from "./Hero";
import Teams from "./Team";
import VideoSection from "./VideoSection";
import Footer from "./Footer";
import VisionMission from "./VisionMission";
import PageMeta from "./PageMeta";
import { getLibraryArticles } from "../services/healthLibraryApi";
import "./HomeRedesign.css";

const services = [
  { title: "Book Appointment", description: "View the existing appointment flow and available options.", path: "/BookAppointment", icon: "bi-calendar2-check", status: "Appointment flow" },
  { title: "AI Health Assistant", description: "Explore the existing assistant experience; responses are not a diagnosis.", path: "/chatbot", icon: "bi-chat-heart", status: "Demo · not clinically validated" },
  { title: "Health Assessment", description: "Use the existing assessment tools for demonstration and learning.", path: "/form", icon: "bi-clipboard2-pulse", status: "Demo · not clinically validated" },
  { title: "Health History", description: "Review health information and records saved to your account.", path: "/health-history", icon: "bi-journal-medical", status: "Sign-in required" },
  { title: "Health Library", description: "Browse published health education articles in Hindi and English.", path: "/health-library", icon: "bi-book-half", status: "Available now" },
  { title: "Explore Specialties", description: "Browse the existing specialty information and assessment links.", path: "/department", icon: "bi-grid-3x3-gap", status: "Explore topics" },
];

const faqs = [
  { question: "Is SwasthaLife a medical provider?", answer: "No. SwasthaLife is a digital health information platform and does not replace a qualified healthcare professional." },
  { question: "Can I use the Health Library without an account?", answer: "Yes. Published Health Library articles are available to browse without signing in." },
  { question: "Does the website provide emergency medical help?", answer: "No. SwasthaLife is not an emergency service. Contact local emergency services or a healthcare provider when urgent help is needed." },
];

function FeaturedArticles() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getLibraryArticles({ page: 1, limit: 30, sort: "latest" })
      .then((result) => {
        if (!active) return;
        const eligible = (result.data || []).filter((article) =>
          article.publicationStatus === "published" &&
          article.reviewer?.name &&
          Array.isArray(article.reviewer.qualifications) &&
          article.reviewer.qualifications.some(Boolean) &&
          article.reviewedAt &&
          !Number.isNaN(Date.parse(article.reviewedAt))
        );
        setArticles(eligible.slice(0, 3));
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Featured articles could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [retry]);

  return (
    <section className="home-section home-featured" aria-labelledby="featured-articles-heading">
      <div className="home-container">
        <header className="home-section__header">
          <div>
            <p className="home-eyebrow">CLINICALLY REVIEWED READING</p>
            <h2 id="featured-articles-heading">Featured Health Articles</h2>
            <p>Articles shown here are taken from the Health Library and include reviewer details.</p>
          </div>
          <Link className="home-text-link" to="/health-library">View all articles <span aria-hidden="true">→</span></Link>
        </header>
        {loading && <p className="home-inline-state" role="status">Loading reviewed articles…</p>}
        {!loading && error && (
          <div className="home-inline-state home-inline-state--error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => setRetry((value) => value + 1)}>Try again</button>
          </div>
        )}
        {!loading && !error && articles.length === 0 && (
          <p className="home-inline-state">No published, reviewed articles are available to feature right now. Browse the Health Library to see current content.</p>
        )}
        {!loading && !error && articles.length > 0 && (
          <div className="home-article-grid">
            {articles.map((article) => (
              <article className="home-article-card" key={article._id}>
                {article.coverImage ? (
                  <img className="home-article-card__image" src={article.coverImage} alt={article.imageAlt?.en || article.title?.en || "Health Library article"} loading="lazy" />
                ) : (
                  <div className="home-article-card__placeholder" aria-hidden="true"><i className="bi bi-journal-medical" /></div>
                )}
                <div className="home-article-card__body">
                  <span className="home-article-card__category">{article.category}</span>
                  <h3>{article.title?.en || article.slug}</h3>
                  <p>{article.summary?.en || article.summary?.hi}</p>
                  <p className="home-article-card__review">
                    Reviewed by {article.reviewer.name}
                    <span>{article.reviewer.qualifications.join(", ")} · {new Date(article.reviewedAt).toLocaleDateString("en-IN")}</span>
                  </p>
                  <Link to={`/en/health-library/${article.slug}`}>Read article <span aria-hidden="true">→</span></Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Services() {
  return (
    <section className="home-section home-services" aria-labelledby="home-services-heading">
      <div className="home-container">
        <header className="home-section__header home-section__header--center">
          <p className="home-eyebrow">SWASTHALIFE PLATFORM · PUBLIC BETA</p>
          <h2 id="home-services-heading">Our Services</h2>
          <p>Explore current website features. Interactive health tools are demonstrations, not clinically validated diagnosis or treatment.</p>
        </header>
        <div className="home-service-grid">
          {services.map((service) => (
            <Link className="home-service-card" key={service.title} to={service.path}>
              <span className="home-service-card__icon" aria-hidden="true"><i className={`bi ${service.icon}`} /></span>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
              <span className="home-service-card__status">{service.status}</span>
              <span className="home-service-card__link">Explore <i className="bi bi-arrow-right" aria-hidden="true" /></span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    {
      title: "Explore Health Information",
      text: "Discover health topics, diseases and educational resources in Hindi and English through the Health Library.",
      icon: "bi-journal-medical",
      links: [{ label: "Browse the Health Library", to: "/health-library" }],
    },
    {
      title: "Explore AI Health Tools",
      status: "Beta",
      text: "Try the experimental symptom-based assessment and AI health assistant with demo data. These tools are not a medical diagnosis.",
      icon: "bi-activity",
      links: [
        { label: "Health assessment", to: "/form" },
        { label: "AI health assistant", to: "/chatbot" },
      ],
    },
    {
      title: "Find a Doctor & Book Appointment",
      status: "Beta",
      text: "Browse doctor profiles and listed appointment slots. Test bookings are not confirmed clinical appointments; look for explicit provider confirmation.",
      icon: "bi-calendar2-check",
      links: [
        { label: "Find a doctor", to: "/doctors" },
        { label: "Appointment workflow", to: "/BookAppointment" },
      ],
    },
    {
      title: "Manage Your Health Journey",
      text: "Sign in to access your health history, assessments and appointment records through your personal dashboard.",
      icon: "bi-person-vcard",
      links: [
        { label: "Personal dashboard", to: "/dashboard" },
        { label: "Health history", to: "/health-history" },
      ],
    },
  ];
  return (
    <section className="home-section home-steps" aria-labelledby="home-steps-heading">
      <div className="home-container">
        <header className="home-section__header home-section__header--center">
          <p className="home-eyebrow">A SIMPLE PLACE TO START</p>
          <h2 id="home-steps-heading">How SwasthaLife Works</h2>
        </header>
        <ol className="home-step-grid">
          {steps.map((step, index) => (
            <li className="home-step-card" key={step.title} data-step={index + 1}>
              <div className="home-step-card__top">
                <span className="home-step-card__number">{String(index + 1).padStart(2, "0")}</span>
                <span className="home-step-card__icon">
                  <i className={`bi ${step.icon}`} aria-hidden="true" />
                </span>
                {step.status && <span className="home-step-card__status">{step.status}</span>}
              </div>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
              <div className="home-step-card__links">
                {step.links.map((link) => (
                  <Link key={link.to} to={link.to}>
                    {link.label}<i className="bi bi-arrow-right" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function ClinicsAndFaq() {
  return (
    <>
      <section className="home-clinic" aria-labelledby="home-clinic-heading">
        <div className="home-container home-clinic__inner">
          <div>
            <p className="home-eyebrow">FUTURE VISION</p>
            <h2 id="home-clinic-heading">For Clinics &amp; Hospitals</h2>
            <p>We envision accessible patient education and communication tools for healthcare organizations. These are future goals, not services currently offered.</p>
          </div>
          <Link className="home-clinic__link" to="/contact">Collaboration inquiry <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
        </div>
      </section>
      <section className="home-section home-faq" aria-labelledby="home-faq-heading">
        <div className="home-container home-faq__layout">
          <div>
            <p className="home-eyebrow">GOOD TO KNOW</p>
            <h2 id="home-faq-heading">Frequently Asked Questions</h2>
            <p>Need help or want to share a suggestion?</p>
            <Link className="home-text-link" to="/contact">Contact us or send feedback <span aria-hidden="true">→</span></Link>
          </div>
          <div className="home-faq__items">
            {faqs.map((faq) => (
              <details key={faq.question}>
                <summary>{faq.question}</summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export default function Home() {
  return (
    <>
      <PageMeta
        title="SwasthaLife | Health Information and Care Access"
        description="Explore health information, appointments and care tools on SwasthaLife. Educational content is not a diagnosis or a substitute for professional medical advice."
        canonicalPath="/"
      />
      <Navbar />
      <Hero />
      <Services />
      <FeaturedArticles />
      <HowItWorks />
      <VideoSection />
      <VisionMission />
      <Teams />
      <ClinicsAndFaq />
      <Footer />
    </>
  );
}
