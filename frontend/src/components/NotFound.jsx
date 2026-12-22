import { Link } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";

export default function NotFound() {
  return (
    <>
      <Navbar />
      <main className="container app-not-found">
        <p className="text-uppercase fw-bold text-primary">404</p>
        <h1>Page not found</h1>
        <p className="text-secondary">This page may have moved or is not available.</p>
        <Link className="btn btn-primary" to="/">Go to home</Link>
      </main>
      <Footer />
    </>
  );
}
