import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";

const ERROR_MESSAGES = {
  account_conflict: "This Google account could not be linked safely. Sign in with your existing account and contact support if needed.",
  account_inactive: "This SwasthaLife account is inactive. Contact support for assistance.",
  cancelled: "Google sign-in was cancelled.",
  configuration: "Google sign-in is temporarily unavailable. Please try email and password instead.",
  email_unverified: "Google could not verify this email address. Choose a verified Google account or use email and password.",
  sign_in_failed: "Google sign-in could not be completed. Please try again.",
};

export default function GoogleAuthCallback() {
  const { refreshSession } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const providerError = searchParams.get("google_error");
  const isNewGoogleSignup = searchParams.get("google_signup") === "1";
  const [error, setError] = useState(ERROR_MESSAGES[providerError] || "");

  useEffect(() => {
    if (providerError) return undefined;
    const controller = new AbortController();
    refreshSession({ signal: controller.signal }).then((user) => {
      if (controller.signal.aborted) return;
      if (!user) {
        setError("Google sign-in could not establish a session. Please try again.");
        return;
      }
      const destination = isNewGoogleSignup && user.role === "PATIENT"
        ? "/"
        : user.role === "DOCTOR"
          ? "/doctor-dashboard"
          : user.role === "ADMIN"
            ? "/admin"
            : "/dashboard";
      navigate(destination, { replace: true });
    });
    return () => controller.abort();
  }, [isNewGoogleSignup, navigate, providerError, refreshSession]);

  return (
    <main className="container min-vh-100 d-flex flex-column align-items-center justify-content-center py-5">
      {error ? (
        <div className="alert alert-danger text-center" role="alert">
          {error}
          <div className="mt-3">
            <a className="btn btn-outline-primary me-2" href="/login">Sign in</a>
            <a className="btn btn-primary" href="/signup">Create an account</a>
          </div>
        </div>
      ) : (
        <div className="text-center" role="status" aria-live="polite">
          <span className="spinner-border text-primary mb-3" aria-hidden="true" />
          <p className="mb-0">Completing your secure Google sign-in...</p>
        </div>
      )}
    </main>
  );
}
