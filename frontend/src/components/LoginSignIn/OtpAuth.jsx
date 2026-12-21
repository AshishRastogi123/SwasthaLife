import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { apiRequest } from "../../api";
import "./AuthResponsive.css";

export default function OtpAuth() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isEmailVerification = location.pathname === "/verify-email";
  const purpose = isEmailVerification ? "EMAIL_VERIFICATION" : "PASSWORD_RESET";
  const [email, setEmail] = useState(
    location.state?.email || searchParams.get("email") || ""
  );
  const [phase, setPhase] = useState(
    isEmailVerification && (location.state?.email || searchParams.get("email"))
      ? "otp"
      : "email"
  );
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [countdown, setCountdown] = useState(location.state?.otpSent ? 60 : 0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(location.state?.verificationError || "");
  const [notice, setNotice] = useState(
    location.state?.otpSent ? "A verification code has been sent to your email." : ""
  );
  const initialSendStarted = useRef(false);

  const sendOtp = useCallback(async (address = email) => {
    if (loading) return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/api/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({ email: address.trim(), purpose }),
      });
      setEmail(address.trim());
      setPhase("otp");
      setCountdown(60);
      setNotice(result.message || "A code has been sent to your email.");
    } catch (requestError) {
      setError(requestError.message || "Unable to send a code. Please try again.");
      if (requestError.code === "GOOGLE_ACCOUNT_VERIFIED" || requestError.code === "EMAIL_ALREADY_VERIFIED") {
        setNotice("This account is already verified. You can sign in instead.");
      }
    } finally {
      setLoading(false);
    }
  }, [email, loading, purpose]);

  useEffect(() => {
    if (
      !isEmailVerification ||
      !email ||
      !location.state?.startSending ||
      initialSendStarted.current
    ) return;
    initialSendStarted.current = true;
    sendOtp(email);
  }, [email, isEmailVerification, location.state?.startSending, sendOtp]);

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const timer = window.setTimeout(() => setCountdown((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  const handleEmailSubmit = async (event) => {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    await sendOtp(email);
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the six-digit code from your email.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest("/api/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), purpose, otp }),
      });
      if (isEmailVerification) {
        toast.success("Email verified. You can now sign in.");
        navigate("/login", { replace: true });
        return;
      }
      setResetToken(result.resetToken);
      setPhase("reset");
      setNotice(result.message || "Code verified. Choose a new password.");
    } catch (verifyError) {
      setError(verifyError.message || "The code could not be verified. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (event) => {
    event.preventDefault();
    if (password.length < 8) {
      setError("Your password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ resetToken, password }),
      });
      toast.success("Password reset. Sign in with your new password.");
      navigate("/login", { replace: true });
    } catch (resetError) {
      setError(resetError.message || "Unable to reset your password. Request a new code and try again.");
    } finally {
      setLoading(false);
    }
  };

  const title = isEmailVerification
    ? "Verify your email"
    : phase === "reset"
      ? "Choose a new password"
      : "Forgot your password?";

  return (
    <main className="otp-auth-page">
      <section className="otp-auth-card" aria-labelledby="otp-auth-title">
        <Link to="/" className="otp-auth-brand">Swastha<span>Life</span></Link>
        <h1 id="otp-auth-title">{title}</h1>
        <p className="otp-auth-intro">
          {isEmailVerification
            ? "Enter the one-time code we send to your email to activate your account."
            : phase === "reset"
              ? "Use a strong password that you have not used for this account before."
              : "We will email a one-time code if an eligible account exists."}
        </p>

        {notice && <div className="alert alert-info" role="status">{notice}</div>}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}

        {phase === "email" && (
          <form onSubmit={handleEmailSubmit}>
            <label className="form-label fw-semibold" htmlFor="otp-email">Email address</label>
            <input
              id="otp-email"
              className="form-control mb-3"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={loading}
            />
            <button className="btn btn-primary w-100" type="submit" disabled={loading}>
              {loading ? "Sending code..." : "Send verification code"}
            </button>
          </form>
        )}

        {phase === "otp" && (
          <>
            <p className="small text-muted">Code sent to <strong>{email}</strong></p>
            <form onSubmit={handleVerify}>
              <label className="form-label fw-semibold" htmlFor="otp-code">Six-digit code</label>
              <input
                id="otp-code"
                className="form-control otp-auth-code mb-3"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                disabled={loading}
                aria-describedby="otp-resend-status"
              />
              <button className="btn btn-primary w-100" type="submit" disabled={loading}>
                {loading
                  ? "Verifying..."
                  : isEmailVerification
                    ? "Verify email"
                    : "Verify code"}
              </button>
            </form>
            <div className="otp-auth-resend">
              <button
                className="btn btn-link p-0"
                type="button"
                onClick={() => sendOtp()}
                disabled={loading || countdown > 0}
              >
                {countdown > 0 ? `Resend code in ${countdown}s` : "Resend code"}
              </button>
              <span id="otp-resend-status" className="visually-hidden" aria-live="polite">
                {countdown > 0 ? `You can request another code in ${countdown} seconds.` : ""}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-link p-0 mt-2"
              onClick={() => { setPhase("email"); setOtp(""); setError(""); }}
              disabled={loading}
            >
              Use a different email
            </button>
          </>
        )}

        {phase === "reset" && (
          <form onSubmit={handlePasswordReset}>
            <label className="form-label fw-semibold" htmlFor="new-password">New password</label>
            <input
              id="new-password"
              className="form-control mb-3"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={loading}
            />
            <label className="form-label fw-semibold" htmlFor="confirm-new-password">Confirm new password</label>
            <input
              id="confirm-new-password"
              className="form-control mb-3"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              disabled={loading}
            />
            <button className="btn btn-primary w-100" type="submit" disabled={loading}>
              {loading ? "Updating password..." : "Reset password"}
            </button>
          </form>
        )}

        <div className="text-center mt-4">
          <Link to="/login">Back to sign in</Link>
        </div>
      </section>
    </main>
  );
}
