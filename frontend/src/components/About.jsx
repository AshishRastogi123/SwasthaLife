import { Link } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import PageMeta from "./PageMeta";
import founderPortrait from "./Images/Team/Ashish.webp";
import "./AboutRedesign.css";

const founderStory = [
  "My journey began as a mathematics student with a curiosity for programming, artificial intelligence and machine learning. While exploring technology, I realised how little I understood about diseases, medicines and healthcare.",
  "This made me think about people facing similar difficulties. Understanding health conditions, recognising when to seek professional care and accessing reliable healthcare information can be challenging, especially when medical terminology is complex or consultations are difficult to afford.",
  "I started developing SwasthaLife to explore how technology could help bridge this knowledge gap. My initial work included experimental symptom-based machine learning models, health history tools, specialty-based navigation and an AI health assistant.",
  "As the project evolved, I recognised the importance of reliable health information, clinical validation, patient privacy and responsible use of AI. SwasthaLife is now taking its first step through an accessible health information platform in Hindi and English.",
];

const values = ["Accessibility", "Responsible Innovation", "Transparency", "Privacy", "Trust"];

function About() {
  return (
    <>
      <PageMeta
        title="About SwasthaLife | Founder and Mission"
        description="Meet Ashish Rastogi, solo founder of SwasthaLife in Bareilly, and learn about the project's health education mission and public beta."
        canonicalPath="/about"
      />
      <Navbar />
      <main className="about-page">
        <section className="about-hero">
          <div className="about-container">
            <span className="about-beta">SwasthaLife · Public Beta</span>
            <p className="about-eyebrow">ABOUT SWASTHALIFE</p>
            <h1>Making Healthcare Information Easier for Everyone</h1>
            <p>SwasthaLife is a health-tech initiative founded by Ashish Rastogi in Bareilly, Uttar Pradesh, with the vision of making healthcare information more understandable, accessible and useful for everyone.</p>
            <Link className="about-button" to="/health-library">Explore the Health Library</Link>
          </div>
        </section>

        <section className="about-section" aria-labelledby="founder-heading">
          <div className="about-container about-founder">
            <figure className="about-founder__photo">
              <img src={founderPortrait} alt="Ashish Rastogi, founder of SwasthaLife" width="800" height="1000" loading="lazy" decoding="async" />
              <figcaption>
                <strong>Ashish Rastogi</strong>
                <span>Solo Founder</span>
                <span>Bareilly, Uttar Pradesh, India</span>
              </figcaption>
            </figure>
            <div className="about-founder__story">
              <p className="about-eyebrow">MEET OUR FOUNDER</p>
              <h2 id="founder-heading">A personal journey toward better health awareness</h2>
              <h3>Founder&apos;s Story</h3>
              {founderStory.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              <p className="about-signature">— Ashish Rastogi, Founder</p>
            </div>
          </div>
        </section>

        <section className="about-section about-section--soft" aria-label="Mission and vision">
          <div className="about-container about-principles">
            <article>
              <span className="about-card-icon" aria-hidden="true"><i className="bi bi-compass" /></span>
              <h2>Our Mission</h2>
              <p>To simplify healthcare information, improve health awareness and help people make informed decisions about seeking appropriate professional care.</p>
            </article>
            <article>
              <span className="about-card-icon" aria-hidden="true"><i className="bi bi-eye" /></span>
              <h2>Our Vision</h2>
              <p>To build an inclusive digital healthcare ecosystem that connects individuals, doctors, clinics and hospitals through accessible information and responsibly developed technology.</p>
            </article>
          </div>
        </section>

        <section className="about-section" aria-labelledby="beta-scope-heading">
          <div className="about-container">
            <p className="about-eyebrow">CLEAR SCOPE, RESPONSIBLE START</p>
            <h2 className="about-section__heading" id="beta-scope-heading">What is available now—and what is future work</h2>
            <div className="about-scope-grid">
              <article>
                <h3>Current public beta</h3>
                <ul>
                  <li>Hindi and English Health Library</li>
                  <li>Searchable health education resources</li>
                  <li>Accessible reading and sharing tools</li>
                </ul>
              </article>
              <article>
                <h3>Future and experimental work</h3>
                <ul>
                  <li>For individuals: healthcare navigation and personal health management</li>
                  <li>Clinically evaluated AI-assisted guidance, if it meets appropriate validation requirements</li>
                  <li>For clinics: patient education, clinic-approved local-language instructions, communication and workflow tools</li>
                  <li>Clinically evaluated AI decision-support research</li>
                </ul>
              </article>
            </div>
            <p className="about-disclaimer">The public beta provides educational information, not diagnosis or treatment. Experimental prediction and AI work is not represented as clinically validated care.</p>
          </div>
        </section>

        <section className="about-section about-section--soft">
          <div className="about-container">
            <p className="about-eyebrow">OUR PRINCIPLES</p>
            <h2 className="about-section__heading">Core Values</h2>
            <ul className="about-values">{values.map((value) => <li key={value}><i className="bi bi-check2-circle" aria-hidden="true" />{value}</li>)}</ul>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

export default About;
