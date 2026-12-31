const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const express = require("express");
const morgan = require("morgan");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const csrfProtection = require("./middleware/csrfProtection");

const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const predictionRoutes = require("./routes/predictionRoutes");
const assessmentRoutes = require("./routes/assessmentRoutes");
const departmentRoutes = require("./routes/departmentRoutes");
const doctorRoutes = require("./routes/doctorRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const emergencyRoutes = require("./routes/emergencyRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const historyRoutes = require("./routes/historyRoutes");
const adminRoutes = require("./routes/adminRoutes");
const userRoutes = require("./routes/userRoutes");
const healthConsentRoutes = require("./routes/healthConsentRoutes");
const chatbotRoutes = require("./routes/chatbotRoutes");
const healthLibraryRoutes = require("./routes/healthLibraryRoutes");
const healthLibraryController = require("./controllers/healthLibraryController");

const app = express();
const serveFrontend = process.env.SERVE_FRONTEND === "true";
const port = process.env.PORT || 3000;
const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
if (serveFrontend && process.env.RENDER_EXTERNAL_URL) {
  allowedOrigins.push(new URL(process.env.RENDER_EXTERNAL_URL).origin);
}

// Middlewares
app.use(morgan("dev"));

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("Origin is not allowed by CORS"));
    },
    credentials: true,
  })
);

app.use("/api/chatbot", express.json({ limit: "16kb" }));
app.use(express.json());
app.use(cookieParser());
app.use(csrfProtection({ allowedOrigins }));

app.get(serveFrontend ? "/healthz" : "/", (req, res) => {
  res.send("API running ✅");
});
app.get("/sitemap.xml", healthLibraryController.sitemap);
app.get("/robots.txt", healthLibraryController.robots);

// Routes
app.use("/api/auth", authRoutes);
app.use("/api", predictionRoutes);
app.use("/api/assessments", assessmentRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/emergencies", emergencyRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/history", historyRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/users", userRoutes);
app.use("/api/consent", healthConsentRoutes);
app.use("/api/chatbot", chatbotRoutes);
app.use("/api", healthLibraryRoutes);

if (serveFrontend) {
  const dist = path.resolve(__dirname, "../frontend/dist");
  app.use("/api", (req, res) => res.status(404).json({ message: "Unknown API route" }));
  app.use(express.static(dist));
  app.get("/{*path}", (req, res, next) => {
    if (path.extname(req.path) || !req.accepts("html")) return next();
    res.sendFile(path.join(dist, "index.html"));
  });
}

app.use((err, req, res, next) => {
  console.error("Unhandled API error:", err);
  if (res.headersSent) return next(err);
  if (err.statusCode) {
    return res.status(err.statusCode).json({ message: err.message });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ message: "The request is too large." });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "The request body must contain valid JSON." });
  }
  if (err.name === "ValidationError") {
    return res.status(400).json({ message: "Validation failed", details: err.errors });
  }
  if (err.code === 11000) {
    return res.status(409).json({ message: "A record with this value already exists" });
  }
  return res.status(500).json({ message: "Internal server error" });
});

module.exports = app;

if (require.main === module) {
  connectDB().then(() => {
    app.listen(port, () => {
      console.log(`Server listening on port ${port}`);
    });
  });
}
