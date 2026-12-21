const escapeHtml = (value) => String(value)
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");

const sendEmail = async ({ to, subject, htmlContent, textContent }) => {
  const { BREVO_API_KEY, BREVO_SENDER_EMAIL, BREVO_SENDER_NAME } = process.env;
  if (!BREVO_API_KEY || !BREVO_SENDER_EMAIL || !BREVO_SENDER_NAME) {
    throw new Error("Brevo email configuration is incomplete");
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": BREVO_API_KEY,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: { email: BREVO_SENDER_EMAIL, name: BREVO_SENDER_NAME },
      to: [{ email: to }],
      subject,
      htmlContent,
      textContent,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    const responseText = await response.text();
    const error = new Error(`Brevo email request failed with status ${response.status}`);
    error.status = response.status;
    error.providerMessage = responseText.slice(0, 500);
    throw error;
  }
};

const sendOtpEmail = ({ to, name, otp, purpose }) => {
  const verification = purpose === "EMAIL_VERIFICATION";
  const action = verification ? "verify your email address" : "reset your password";
  const subject = verification ? "Verify your SwasthaLife email" : "Reset your SwasthaLife password";
  const safeName = escapeHtml(name || "there");
  const safeOtp = escapeHtml(otp);

  return sendEmail({
    to,
    subject,
    htmlContent: `
      <div style="font-family:Arial,sans-serif;color:#24364b;line-height:1.6;max-width:560px;margin:0 auto;padding:24px">
        <h1 style="color:#1557b0;font-size:22px">SwasthaLife</h1>
        <p>Hello ${safeName},</p>
        <p>Use this one-time code to ${action}:</p>
        <p style="font-size:30px;font-weight:700;letter-spacing:8px;color:#1557b0">${safeOtp}</p>
        <p>This code expires in 10 minutes. If you did not request it, you can ignore this email.</p>
        <p style="color:#65748b;font-size:13px">For your security, SwasthaLife will never ask you to share this code with anyone.</p>
      </div>
    `,
    textContent: `Hello ${name || "there"},\n\nUse this one-time code to ${action}: ${otp}\n\nThe code expires in 10 minutes. If you did not request it, ignore this email.`,
  });
};

module.exports = { sendEmail, sendOtpEmail };
