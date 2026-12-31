import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import PageMeta from "./PageMeta";
import { apiRequest } from "../api";
import "./CarePages.css";

const sortSlots = (slots = []) => [...slots].sort();

export default function DoctorDirectory() {
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const loadDoctors = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest("/api/doctors");
      setDoctors(result?.data || []);
    } catch (requestError) {
      setError(requestError.message || "Doctor availability is temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadDoctors(); }, [loadDoctors]);

  const filteredDoctors = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return doctors;
    return doctors.filter((doctor) => [
      doctor.userId?.name,
      doctor.departmentId?.name,
      ...(doctor.qualifications || []),
    ].some((value) => value?.toLowerCase().includes(query)));
  }, [doctors, search]);

  return (
    <>
      <PageMeta
        title="Find a Doctor | SwasthaLife"
        description="Browse the current SwasthaLife doctor directory, view listed qualifications and appointment times, and use the existing booking flow."
        canonicalPath="/doctors"
      />
      <Navbar />
      <main className="care-page container" aria-labelledby="doctors-title">
        <header className="care-page__header">
          <div>
            <p className="care-page__eyebrow">CARE TEAM</p>
            <h1 id="doctors-title">Find a doctor</h1>
            <p>Browse verified professionals and review their available appointment times.</p>
          </div>
          <label className="care-search">
            <span className="visually-hidden">Search doctors or specialties</span>
            <i className="bi bi-search" aria-hidden="true" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search doctors or specialties" />
          </label>
        </header>

        {loading && (
          <div className="care-grid" role="status" aria-label="Loading doctors">
            {[1, 2, 3].map((item) => <div className="care-card care-card--skeleton" key={item}><span /><span /><span /></div>)}
          </div>
        )}
        {!loading && error && (
          <div className="care-state care-state--error" role="alert">
            <p>{error}</p>
            <button type="button" className="btn btn-outline-primary" onClick={loadDoctors}>Retry</button>
          </div>
        )}
        {!loading && !error && filteredDoctors.length === 0 && (
          <div className="care-state">
            <i className="bi bi-person-x" aria-hidden="true" />
            <h2>{doctors.length ? "No matching doctors" : "No doctors available right now"}</h2>
            <p>{doctors.length
              ? "Try a different name or specialty."
              : "There are currently no verified doctors accepting appointments. Please check again later."}</p>
          </div>
        )}
        {!loading && !error && filteredDoctors.length > 0 && (
          <div className="care-grid">
            {filteredDoctors.map((doctor) => {
              const nextSlot = sortSlots(doctor.availableSlots)[0];
              return (
                <article className="care-card" key={doctor._id}>
                  <div className="care-card__top">
                    <div className="care-avatar" aria-hidden="true">
                      {(doctor.userId?.name || "Dr").split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
                    </div>
                    <span className="care-verified"><i className="bi bi-patch-check-fill" aria-hidden="true" /> Verified</span>
                  </div>
                  <h2>{doctor.userId?.name || "Doctor"}</h2>
                  <p className="care-card__specialty">{doctor.departmentId?.name || "Specialty not listed"}</p>
                  <div className="care-card__qualification">
                    <strong>Qualifications</strong>
                    <span>{doctor.qualifications?.length ? doctor.qualifications.join(", ") : "Not provided"}</span>
                  </div>
                  <div className="care-card__slot">
                    <i className="bi bi-clock" aria-hidden="true" />
                    {nextSlot
                      ? <>Next available time: <strong>{nextSlot}</strong><small>Choose a date to confirm availability.</small></>
                      : "No appointment times listed. Please check back later."}
                  </div>
                  <button
                    className="btn btn-primary w-100 mt-auto"
                    type="button"
                    disabled={!nextSlot}
                    onClick={() => navigate(`/BookAppointment?departmentId=${encodeURIComponent(doctor.departmentId?._id || "")}&doctorId=${encodeURIComponent(doctor._id)}`)}
                  >
                    {nextSlot ? "Book an appointment" : "Currently unavailable"}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
