import { Link } from "react-router-dom";
import logo from "./Images/LogoFinal.webp";
import "./Footer.css";

const socialLinks = [
  { label: "X", href: "https://x.com/SwasthaLifee", icon: "bi-twitter-x" },
  { label: "YouTube", href: "https://www.youtube.com/@SwasthaLifeIndia", icon: "bi-youtube" },
  { label: "Instagram", href: "https://www.instagram.com/swasthalife/", icon: "bi-instagram" },
  { label: "Reddit", href: "https://www.reddit.com/user/SwasthaLife/", icon: "bi-reddit" },
  { label: "GitHub", href: "https://github.com/SwasthaLifeIndia", icon: "bi-github" },
  { label: "LinkedIn", href: "https://www.linkedin.com/company/swasthalife/", icon: "bi-linkedin" },
];

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__main container">
        <section className="site-footer__brand" aria-labelledby="footer-brand">
          <img src={logo} alt="" width="148" height="52" loading="lazy" decoding="async" />
          <h2 id="footer-brand">SwasthaLife India</h2>
          <p>Health information and assessment tools to support informed conversations with qualified healthcare professionals.</p>
        </section>
        <nav className="site-footer__links" aria-label="Footer links">
          <h2>Explore</h2>
          <Link to="/department">Departments</Link>
          <Link to="/doctors">Find a doctor</Link>
          <Link to="/health-library">Health library</Link>
          <Link to="/BookAppointment">Appointments</Link>
          <Link to="/privacy">Privacy policy</Link>
          <Link to="/terms">Terms of service</Link>
        </nav>
        <section className="site-footer__contact" aria-labelledby="footer-contact">
          <h2 id="footer-contact">Connect with us</h2>
          <a href="mailto:swasthalife.health@gmail.com">swasthalife.health@gmail.com</a>
          <div className="site-footer__socials" aria-label="SwasthaLife social media">
            {socialLinks.map(({ label, href, icon }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}>
                <i className={`bi ${icon}`} aria-hidden="true" />
              </a>
            ))}
          </div>
        </section>
      </div>
      <div className="site-footer__bottom">
        <p>© {new Date().getFullYear()} SwasthaLife India. Health information is not a substitute for professional medical advice.</p>
      </div>
    </footer>
  );
}
