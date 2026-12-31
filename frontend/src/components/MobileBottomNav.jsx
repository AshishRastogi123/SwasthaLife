import { Link, useLocation } from "react-router-dom";
import "./MobileBottomNav.css";

const links = [
  { label: "Home", to: "/", icon: "bi-house-door" },
  { label: "Doctors", to: "/doctors", icon: "bi-person-heart" },
  { label: "Health Library", to: "/health-library", icon: "bi-heart-pulse" },
  { label: "Profile", to: "/profile", icon: "bi-person" },
];

export default function MobileBottomNav() {
  const { pathname } = useLocation();
  if (["/login", "/Signup", "/verify-email", "/forgot-password", "/dashboard"].includes(pathname)) return null;

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      {links.map(({ label, to, icon }) => {
        const active = pathname === to || (to !== "/" && pathname.startsWith(to));
        return (
          <Link
            key={to}
            className={`mobile-bottom-nav__link${active ? " is-active" : ""}`}
            to={to}
            aria-current={active ? "page" : undefined}
          >
            <i className={`bi ${icon}`} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
