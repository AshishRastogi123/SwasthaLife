import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import { useUserProfile } from "../hooks/useUserProfile";
import Navbar from "./Navbar";
import Footer from "./Footer";
import "./PatientActions.css";

const dateLabel = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
};

function DataState({ loading, error, empty, retry, children }) {
  if (loading) {
    return (
      <div className="dashboard-skeleton" role="status" aria-label="Loading">
        <span /><span /><span />
      </div>
    );
  }
  if (error) {
    return (
      <div className="dashboard-state dashboard-state--error" role="alert">
        <p>{error}</p>
        <button className="btn btn-outline-primary btn-sm" type="button" onClick={retry}>Retry</button>
      </div>
    );
  }
  if (empty) return <p className="dashboard-state">{empty}</p>;
  return children;
}

export default function UserButton() {
  const { user } = useAuth();
  const { profile, isLoading: profileLoading, error: profileError, refresh: refreshProfile } = useUserProfile();
  const [data, setData] = useState({
    appointments: { loading: true, error: "", items: [] },
    history: { loading: true, error: "", items: [] },
    notifications: { loading: true, error: "", items: [] },
  });

  const loadSection = useCallback(async (key, path) => {
    setData((current) => ({ ...current, [key]: { ...current[key], loading: true, error: "" } }));
    try {
      const result = await apiRequest(path);
      setData((current) => ({
        ...current,
        [key]: { loading: false, error: "", items: result?.data || [] },
      }));
    } catch (error) {
      setData((current) => ({
        ...current,
        [key]: { ...current[key], loading: false, error: error.message || "This service is temporarily unavailable." },
      }));
    }
  }, []);

  const refreshDashboard = useCallback(() => {
    loadSection("appointments", "/api/appointments/mine");
    loadSection("history", "/api/history/mine?page=1&limit=10");
    loadSection("notifications", "/api/notifications");
    refreshProfile();
  }, [loadSection, refreshProfile]);

  useEffect(() => {
    refreshDashboard();
  }, [refreshDashboard]);

  const upcoming = data.appointments.items
    .filter((appointment) =>
      new Date(appointment.appointmentDate) >= new Date(new Date().setHours(0, 0, 0, 0)) &&
      ["PENDING", "CONFIRMED"].includes(appointment.status)
    )
    .sort((a, b) => new Date(a.appointmentDate) - new Date(b.appointmentDate)
      || (a.appointmentTime || "").localeCompare(b.appointmentTime || ""))
    .slice(0, 3);
  const assessments = data.history.items.filter((event) => event.type === "ASSESSMENT").slice(0, 3);
  const notifications = data.notifications.items.slice(0, 3);
  const completion = profile?.profileCompletion;

  return (
    <>
      <Navbar />
      <main className="patient-dashboard container" aria-labelledby="dashboard-title">
        <header className="patient-dashboard__header">
          <div>
            <p className="patient-dashboard__eyebrow">YOUR HEALTH, IN ONE PLACE</p>
            <h1 id="dashboard-title">Welcome{user?.name ? `, ${user.name.split(" ")[0]}` : " back"}</h1>
            <p className="text-secondary mb-0">Your care updates and health tools, all together.</p>
          </div>
          <Link className="btn btn-outline-primary patient-dashboard__home" to="/">
            <i className="bi bi-house-door me-2" aria-hidden="true" />
            Go to home
          </Link>
        </header>

        <div className="patient-dashboard__grid">
          <section className="dashboard-panel dashboard-panel--wide">
            <div className="dashboard-panel__heading">
              <div>
                <p className="dashboard-panel__eyebrow">YOUR CARE</p>
                <h2>Upcoming appointments</h2>
              </div>
              <Link to="/BookAppointment" className="dashboard-text-link">Book appointment <span aria-hidden="true">→</span></Link>
            </div>
            <DataState
              loading={data.appointments.loading}
              error={data.appointments.error}
              retry={() => loadSection("appointments", "/api/appointments/mine")}
              empty={upcoming.length ? "" : "No upcoming appointments. Book a visit when you need one."}
            >
              {upcoming.length ? (
                <div className="dashboard-list">
                  {upcoming.map((appointment) => (
                    <article className="dashboard-list-item" key={appointment._id}>
                      <div className="dashboard-date-tile">
                        <span>{dateLabel(appointment.appointmentDate)}</span>
                        <strong>{appointment.appointmentTime || "Time pending"}</strong>
                      </div>
                      <div className="dashboard-list-item__content">
                        <h3>{appointment.departmentId?.name || "Appointment"}</h3>
                        <p>{appointment.doctorId?.userId?.name || "Doctor to be confirmed"}</p>
                      </div>
                      <span className={`status-pill status-pill--${appointment.status?.toLowerCase() || "pending"}`}>
                        {appointment.status || "Pending"}
                      </span>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="dashboard-state">No upcoming appointments. Book a visit when you need one.</p>
              )}
            </DataState>
          </section>

          <section className="dashboard-panel">
            <div className="dashboard-panel__heading">
              <div>
                <p className="dashboard-panel__eyebrow">YOUR DETAILS</p>
                <h2>Profile completion</h2>
              </div>
              <i className="bi bi-person-vcard dashboard-panel__icon" aria-hidden="true" />
            </div>
            <DataState loading={profileLoading} error={profileError} retry={refreshProfile}>
              {completion ? (
                <>
                  <div className="dashboard-progress-label">
                    <strong>{completion.percentage}%</strong>
                    <span>{completion.completed} of {completion.total} details</span>
                  </div>
                  <div className="progress dashboard-progress" role="progressbar" aria-label="Profile completion"
                    aria-valuenow={completion.percentage} aria-valuemin="0" aria-valuemax="100">
                    <div className="progress-bar" style={{ width: `${completion.percentage}%` }} />
                  </div>
                  <Link to="/profile/edit" className="dashboard-text-link">Complete your profile <span aria-hidden="true">→</span></Link>
                </>
              ) : <p className="dashboard-state">Profile completion details are unavailable.</p>}
            </DataState>
          </section>

          <section className="dashboard-panel">
            <div className="dashboard-panel__heading">
              <div>
                <p className="dashboard-panel__eyebrow">ASSESSMENTS</p>
                <h2>Past assessments</h2>
              </div>
              <Link to="/health-history" className="dashboard-text-link">View all</Link>
            </div>
            <DataState
              loading={data.history.loading}
              error={data.history.error}
              retry={() => loadSection("history", "/api/history/mine?page=1&limit=10")}
              empty={assessments.length ? "" : "Your completed assessments will appear here."}
            >
              {assessments.length ? (
                <ul className="dashboard-simple-list">
                  {assessments.map((assessment) => (
                    <li key={assessment.id}>
                      <span className="dashboard-list-dot" aria-hidden="true" />
                      <div><strong>{assessment.title}</strong><small>{dateLabel(assessment.date)}</small></div>
                    </li>
                  ))}
                </ul>
              ) : <p className="dashboard-state">Your completed assessments will appear here.</p>}
            </DataState>
          </section>

          <section className="dashboard-panel">
            <div className="dashboard-panel__heading">
              <div>
                <p className="dashboard-panel__eyebrow">UPDATES</p>
                <h2>Notifications</h2>
              </div>
              <i className="bi bi-bell dashboard-panel__icon" aria-hidden="true" />
            </div>
            <DataState
              loading={data.notifications.loading}
              error={data.notifications.error}
              retry={() => loadSection("notifications", "/api/notifications")}
              empty={notifications.length ? "" : "You’re all caught up. New updates will appear here."}
            >
              {notifications.length ? (
                <ul className="dashboard-simple-list">
                  {notifications.map((notification) => (
                    <li key={notification._id}>
                      <span className={`dashboard-list-dot${notification.read ? " is-read" : ""}`} aria-hidden="true" />
                      <div><strong>{notification.title}</strong><small>{notification.message}</small></div>
                    </li>
                  ))}
                </ul>
              ) : <p className="dashboard-state">You’re all caught up. New updates will appear here.</p>}
            </DataState>
          </section>

          <section className="dashboard-panel dashboard-panel--actions">
            <div className="dashboard-panel__heading">
              <div>
                <p className="dashboard-panel__eyebrow">GET STARTED</p>
                <h2>Quick actions</h2>
              </div>
            </div>
            <div className="dashboard-actions">
              <Link to="/form"><i className="bi bi-clipboard2-pulse" aria-hidden="true" /><span>Start a health assessment</span><b aria-hidden="true">→</b></Link>
              <Link to="/doctors"><i className="bi bi-person-heart" aria-hidden="true" /><span>Find a doctor</span><b aria-hidden="true">→</b></Link>
              <Link to="/health-library"><i className="bi bi-journal-medical" aria-hidden="true" /><span>Explore health library</span><b aria-hidden="true">→</b></Link>
              <Link to="/chatbot"><i className="bi bi-chat-dots" aria-hidden="true" /><span>Ask the health assistant</span><b aria-hidden="true">→</b></Link>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
