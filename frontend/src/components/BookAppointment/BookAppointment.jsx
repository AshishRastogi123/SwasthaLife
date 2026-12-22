import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import "bootstrap/dist/css/bootstrap.min.css";
import Navbar from "../Navbar";
import Footer from "../Footer";
import { apiRequest } from "../../api";

const initialForm = {
  departmentId: "",
  doctorId: "",
  appointmentDate: "",
  appointmentTime: "",
  reason: "",
};

const today = (() => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
})();

function AppointmentStatus({ status }) {
  const classes = {
    PENDING: "text-bg-warning",
    CONFIRMED: "text-bg-success",
    CANCELLED: "text-bg-secondary",
    COMPLETED: "text-bg-primary",
    NO_SHOW: "text-bg-danger",
  };
  return <span className={`badge ${classes[status] || "text-bg-secondary"}`}>{status}</span>;
}

function AppointmentTimeline({ status }) {
  const steps = ["PENDING", "CONFIRMED", "COMPLETED"];
  const currentStep = steps.indexOf(status);
  if (status === "CANCELLED" || status === "NO_SHOW") {
    return <p className="appointment-timeline__terminal" role="status">Request {status === "CANCELLED" ? "cancelled" : "closed as no-show"}</p>;
  }
  return (
    <ol className="appointment-timeline" aria-label={`Appointment status: ${status.toLowerCase()}`}>
      {steps.map((step, index) => {
        const complete = currentStep >= index;
        const active = currentStep === index;
        return (
          <li className={complete ? "is-complete" : ""} key={step} aria-current={active ? "step" : undefined}>
            <span aria-hidden="true">{complete ? "✓" : index + 1}</span>
            <small>{step === "PENDING" ? "Requested" : step === "CONFIRMED" ? "Confirmed" : "Completed"}</small>
          </li>
        );
      })}
    </ol>
  );
}

export default function BookAppointment() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [slots, setSlots] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [slotError, setSlotError] = useState("");
  const [slotRetry, setSlotRetry] = useState(0);

  const departmentDoctors = useMemo(
    () => doctors.filter((doctor) => doctor.departmentId?._id === form.departmentId),
    [doctors, form.departmentId]
  );

  useEffect(() => {
    const departmentId = searchParams.get("departmentId");
    const doctorId = searchParams.get("doctorId");
    if (departmentId && doctorId) {
      setForm((current) => ({ ...current, departmentId, doctorId }));
    }
  }, [searchParams]);

  const loadBookingData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [departmentResult, doctorResult, appointmentResult] = await Promise.all([
        apiRequest("/api/departments"),
        apiRequest("/api/doctors"),
        apiRequest("/api/appointments/mine"),
      ]);
      setDepartments(departmentResult.data || []);
      setDoctors(doctorResult.data || []);
      setAppointments(appointmentResult.data || []);
    } catch (loadError) {
      if (loadError.status === 401) {
        navigate("/login");
      } else {
        setError(loadError.message || "Appointment booking is temporarily unavailable.");
      }
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => { loadBookingData(); }, [loadBookingData]);

  useEffect(() => {
    if (!form.doctorId || !form.appointmentDate) {
      setSlots([]);
      return;
    }
    const controller = new AbortController();
    const loadSlots = async () => {
      setSlotsLoading(true);
      setSlotError("");
      try {
        const result = await apiRequest(
          `/api/appointments/available?doctorId=${encodeURIComponent(form.doctorId)}&date=${encodeURIComponent(form.appointmentDate)}`,
          { signal: controller.signal }
        );
        setSlots(result.data || []);
      } catch (slotError) {
        if (slotError.name !== "AbortError") {
          setSlots([]);
          setSlotError(slotError.message || "Availability could not be loaded.");
        }
      } finally {
        if (!controller.signal.aborted) setSlotsLoading(false);
      }
    };
    loadSlots();
    return () => controller.abort();
  }, [form.doctorId, form.appointmentDate, slotRetry]);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === "departmentId" ? { doctorId: "", appointmentTime: "" } : {}),
      ...(name === "doctorId" || name === "appointmentDate" ? { appointmentTime: "" } : {}),
    }));
    setError("");
    setSlotError("");
    setSuccess("");
  };

  const submit = (event) => {
    event.preventDefault();
    setReviewing(true);
    setError("");
    setSuccess("");
  };

  const confirmAppointment = async () => {
    setSubmitting(true);
    setError("");
    try {
      const result = await apiRequest("/api/appointments", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setAppointments((current) => [result.data, ...current]);
      setForm(initialForm);
      setSlots([]);
      setReviewing(false);
      setSuccess(result.message || "Appointment request submitted.");
    } catch (submitError) {
      setError(submitError.message || "Your appointment request could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  };

  const cancel = async (appointmentId) => {
    setError("");
    try {
      const result = await apiRequest(`/api/appointments/${appointmentId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "CANCELLED" }),
      });
      setAppointments((current) =>
        current.map((appointment) => (appointment._id === appointmentId ? result.data : appointment))
      );
    } catch (cancelError) {
      setError(cancelError.message || "This appointment could not be cancelled.");
    }
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <main className="container py-5 mt-5" role="status" aria-label="Loading appointment booking">
          <div className="appointment-skeleton"><span /><span /><span /></div>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className="container py-5 mt-5">
        <h1 className="text-primary mb-4">Book an Appointment</h1>
        <ol className="appointment-steps" aria-label="Appointment booking steps">
          {["Department", "Doctor", "Date & time", "Confirm"].map((step, index) => {
            const complete = index === 0 ? Boolean(form.departmentId) : index === 1 ? Boolean(form.doctorId) : index === 2 ? Boolean(form.appointmentDate && form.appointmentTime) : reviewing;
            return <li className={complete ? "is-complete" : ""} key={step}><span>{index + 1}</span>{step}</li>;
          })}
        </ol>
        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
            {reviewing && <button type="button" className="btn btn-outline-danger btn-sm ms-2" onClick={confirmAppointment} disabled={submitting}>Retry submission</button>}
            {!reviewing && !departments.length && <button type="button" className="btn btn-outline-danger btn-sm ms-2" onClick={loadBookingData}>Retry loading</button>}
          </div>
        )}
        {success && <div className="alert alert-success" role="status">{success}</div>}
        {!error && departments.length === 0 && (
          <div className="alert alert-info" role="status">Departments are not available right now. Please try again later.</div>
        )}
        {!departments.length && (
          <button type="button" className="btn btn-outline-primary mb-3" onClick={loadBookingData}>Retry loading booking options</button>
        )}
        {departments.length > 0 && (
          <form className="card shadow-sm p-4 mb-5" onSubmit={submit}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label" htmlFor="appointment-department">Department</label>
                <select id="appointment-department" className="form-select" name="departmentId" value={form.departmentId} onChange={updateField} required disabled={reviewing}>
                  <option value="">Select department</option>
                  {departments.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
                </select>
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor="appointment-doctor">Doctor</label>
                <select id="appointment-doctor" className="form-select" name="doctorId" value={form.doctorId} onChange={updateField} required disabled={!form.departmentId || reviewing}>
                  <option value="">Select doctor</option>
                  {departmentDoctors.map((doctor) => (
                    <option key={doctor._id} value={doctor._id}>
                      {doctor.userId?.name || doctor.userId?.email} — verified{doctor.qualifications?.length ? ` · ${doctor.qualifications.join(", ")}` : ""}
                    </option>
                  ))}
                </select>
                {form.departmentId && departmentDoctors.length === 0 && (
                  <small className="text-muted d-block mt-1">No verified doctors are currently available in this department.</small>
                )}
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor="appointment-date">Date</label>
                <input id="appointment-date" className="form-control" type="date" name="appointmentDate" min={today} value={form.appointmentDate} onChange={updateField} required disabled={!form.doctorId || reviewing} />
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor="appointment-time">Available slot</label>
                <select id="appointment-time" className="form-select" name="appointmentTime" value={form.appointmentTime} onChange={updateField} required disabled={!form.appointmentDate || slotsLoading || reviewing}>
                  <option value="">{slotsLoading ? "Loading slots..." : "Select a slot"}</option>
                  {slots.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
                </select>
                {slotError && (
                  <div className="alert alert-danger mt-2 mb-0" role="alert">
                    {slotError}
                    <button type="button" className="btn btn-outline-danger btn-sm ms-2" onClick={() => setSlotRetry((count) => count + 1)}>Retry availability</button>
                  </div>
                )}
                {!slotError && !slotsLoading && form.appointmentDate && form.doctorId && slots.length === 0 && (
                  <small className="text-muted d-block mt-1">No appointment times are available for this date. Choose another date.</small>
                )}
                {slotsLoading && <div className="appointment-slot-skeleton" role="status">Checking available times…</div>}
              </div>
              <div className="col-12">
                <label className="form-label" htmlFor="appointment-reason">Reason for visit</label>
                <textarea id="appointment-reason" className="form-control" name="reason" rows="3" maxLength="1000" value={form.reason} onChange={updateField} required disabled={reviewing} />
              </div>
            </div>
            {!reviewing && (
              <button className="btn btn-primary mt-4 align-self-start" type="submit" disabled={submitting || slotsLoading}>
                Review appointment
              </button>
            )}
            {reviewing && (
              <section className="appointment-confirmation mt-4" aria-labelledby="appointment-review-title">
                <h2 id="appointment-review-title" className="h5">Confirm your appointment request</h2>
                <p className="mb-1"><strong>Department:</strong> {departments.find((department) => department._id === form.departmentId)?.name}</p>
                <p className="mb-1"><strong>Doctor:</strong> {departmentDoctors.find((doctor) => doctor._id === form.doctorId)?.userId?.name || "Selected doctor"}</p>
                <p className="mb-1"><strong>Date & time:</strong> {form.appointmentDate} · {form.appointmentTime}</p>
                <p className="mb-3"><strong>Reason:</strong> {form.reason}</p>
                <div className="d-flex flex-wrap gap-2">
                  <button className="btn btn-outline-primary" type="button" onClick={() => setReviewing(false)} disabled={submitting}>Back to edit</button>
                  <button className="btn btn-primary" type="button" onClick={confirmAppointment} disabled={submitting}>
                    {submitting ? "Submitting…" : "Confirm appointment"}
                  </button>
                </div>
              </section>
            )}
          </form>
        )}

        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h2 className="h4 mb-0">My appointments</h2>
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={loadBookingData}>Refresh appointments</button>
        </div>
        {appointments.length === 0 ? <div className="alert alert-light border">No appointments found.</div> : (
          <div className="row g-3">
            {appointments.map((appointment) => (
              <div className="col-lg-6" key={appointment._id}>
                <article className="card h-100 shadow-sm">
                  <div className="card-body">
                    <div className="d-flex justify-content-between gap-2">
                      <h3 className="h5">{appointment.departmentId?.name || "Department"}</h3>
                      <AppointmentStatus status={appointment.status} />
                    </div>
                    <p className="mb-1"><strong>Doctor:</strong> {appointment.doctorId?.userId?.name || "Assigned doctor"}</p>
                    <p className="mb-1"><strong>Date:</strong> {new Date(appointment.appointmentDate).toLocaleDateString()}</p>
                    <p className="mb-1"><strong>Time:</strong> {appointment.appointmentTime}</p>
                    <p className="mb-3"><strong>Reason:</strong> {appointment.reason}</p>
                    <AppointmentTimeline status={appointment.status} />
                    {["PENDING", "CONFIRMED"].includes(appointment.status) && (
                      <button className="btn btn-outline-danger btn-sm mt-3" type="button" onClick={() => cancel(appointment._id)}>Cancel appointment</button>
                    )}
                  </div>
                </article>
              </div>
            ))}
          </div>
        )}
        <button className="btn btn-outline-primary mt-4" type="button" onClick={() => navigate("/")}>Go to home</button>
      </main>
      <Footer />
    </>
  );
}
