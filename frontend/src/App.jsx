import "./App.css";
import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import { AuthProvider } from "./auth/AuthContext.jsx";
import MobileBottomNav from "./components/MobileBottomNav.jsx";
import HealthConsentGate from "./components/HealthConsentGate.jsx";

const Home = lazy(() => import("./components/Home"));
const About = lazy(() => import("./components/About"));
const Department = lazy(() => import("./components/Department"));
const DiseasePredictionForm = lazy(() => import("./components/DepartmentForms/DiseasePredictionForm.jsx"));
const DiseaseStep2 = lazy(() => import("./components/DepartmentForms/DiseaseStep2.jsx"));
const FamilyMedicine = lazy(() => import("./components/DepartmentButtons/FamilyMedicine.jsx"));
const FemaleHealth = lazy(() => import("./components/DepartmentButtons/FemaleHealth.jsx"));
const EyeVisionService = lazy(() => import("./components/DepartmentButtons/EyeVisionService.jsx"));
const HeartScience = lazy(() => import("./components/DepartmentButtons/HeartScience.jsx"));
const SkinHealthDepartment = lazy(() => import("./components/DepartmentButtons/SkinHealthDepartment.jsx"));
const ChildHealthServices = lazy(() => import("./components/DepartmentButtons/ChildHealthServices.jsx"));
const Login = lazy(() => import("./components/LoginSignIn/Login.jsx"));
const Signup = lazy(() => import("./components/LoginSignIn/Signup.jsx"));
const GoogleAuthCallback = lazy(() => import("./components/LoginSignIn/GoogleAuthCallback.jsx"));
const OtpAuth = lazy(() => import("./components/LoginSignIn/OtpAuth.jsx"));
const UserButton = lazy(() => import("./components/UserButton"));
const SymptomForm = lazy(() => import("./components/form/form"));
const Chatbot = lazy(() => import("./components/ChatBot/ChatBot"));
const Documentation = lazy(() => import("./components/NavbarComponents/Documentation .jsx"));
const Blog = lazy(() => import("./components/Blog.jsx"));
const Contact = lazy(() => import("./components/contact.jsx"));
const BookAppointment = lazy(() => import("./components/BookAppointment/BookAppointment.jsx"));
const DoctorDashboard = lazy(() => import("./components/DoctorDashboard.jsx"));
const PatientHealthHistory = lazy(() => import("./components/PatientHealthHistory.jsx"));
const AdminDashboard = lazy(() => import("./components/AdminDashboard.jsx"));
const AdminAuditLogs = lazy(() => import("./components/AdminAuditLogs.jsx"));
const PrivacyPolicy = lazy(() => import("./components/PrivacyPolicy.jsx"));
const TermsOfService = lazy(() => import("./components/TermsOfService.jsx"));
const ProfilePage = lazy(() => import("./components/ProfilePage.jsx"));
const AdminDoctorVerifications = lazy(() => import("./components/AdminDoctorVerifications.jsx"));
const DoctorDirectory = lazy(() => import("./components/DoctorDirectory.jsx"));
const HealthLibrary = lazy(() => import("./components/HealthLibrary.jsx"));
const HealthArticleDetails = lazy(() => import("./components/healthLibrary/HealthArticleDetails.jsx"));
const AdminHealthLibrary = lazy(() => import("./components/AdminHealthLibrary.jsx"));
const DoctorHealthLibraryReviews = lazy(() => import("./components/DoctorHealthLibraryReviews.jsx"));
const NotFound = lazy(() => import("./components/NotFound.jsx"));

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<main className="app-route-loading" role="status">Loading page…</main>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/department" element={<Department />} />
            <Route path="/doctors" element={<DoctorDirectory />} />
            <Route path="/health-library" element={<HealthLibrary />} />
            <Route path="/health-library/:slug" element={<HealthArticleDetails />} />
            <Route path="/en/health-library" element={<HealthLibrary />} />
            <Route path="/hi/health-library" element={<HealthLibrary />} />
            <Route path="/en/health-library/:slug" element={<HealthArticleDetails />} />
            <Route path="/hi/health-library/:slug" element={<HealthArticleDetails />} />
            <Route path="/family-medicine" element={<FamilyMedicine />} />
            <Route path="/female-health" element={<FemaleHealth />} />
            <Route path="EyeVisionService" element={<EyeVisionService />} />
            <Route path="HeartScience" element={<HeartScience />} />
            <Route path="SkinHealthDepartment" element={<SkinHealthDepartment />} />
            <Route path="ChildHealthServices" element={<ChildHealthServices />} />
            <Route path="/DiseasePredictionForm" element={<ProtectedRoute roles={["PATIENT"]}><HealthConsentGate><DiseasePredictionForm /></HealthConsentGate></ProtectedRoute>} />
            <Route path="/DiseasePredictionForm/DiseaseStep2" element={<ProtectedRoute roles={["PATIENT"]}><HealthConsentGate><DiseaseStep2 /></HealthConsentGate></ProtectedRoute>} />
            <Route path="documentation" element={<Documentation />} />
            <Route path="/Blog" element={<Blog />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="/login" element={<Login />} />
            <Route path="/Signup" element={<Signup />} />
            <Route path="/auth/callback" element={<GoogleAuthCallback />} />
            <Route path="/verify-email" element={<OtpAuth />} />
            <Route path="/forgot-password" element={<OtpAuth />} />
            <Route path="/BookAppointment" element={<ProtectedRoute roles={["PATIENT"]}><HealthConsentGate><BookAppointment /></HealthConsentGate></ProtectedRoute>} />
            <Route path="/doctor-dashboard" element={<ProtectedRoute roles={["DOCTOR"]}><DoctorDashboard /></ProtectedRoute>} />
            <Route path="/doctor-dashboard/health-library-reviews" element={<ProtectedRoute roles={["DOCTOR"]}><DoctorHealthLibraryReviews /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute roles={["ADMIN"]}><AdminDashboard /></ProtectedRoute>} />
            <Route path="/admin/health-library" element={<ProtectedRoute roles={["ADMIN"]}><AdminHealthLibrary /></ProtectedRoute>} />
            <Route path="/admin/audit-logs" element={<ProtectedRoute roles={["ADMIN"]}><AdminAuditLogs /></ProtectedRoute>} />
            <Route path="/admin/doctor-verifications" element={<ProtectedRoute roles={["ADMIN"]}><AdminDoctorVerifications /></ProtectedRoute>} />
            <Route path="/health-history" element={<ProtectedRoute roles={["PATIENT"]}><PatientHealthHistory /></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute roles={["PATIENT"]}><UserButton /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/profile/edit" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/profile/health" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/profile/medical-history" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/form" element={<ProtectedRoute roles={["PATIENT"]}><HealthConsentGate><SymptomForm /></HealthConsentGate></ProtectedRoute>} />
            <Route path="/chatbot" element={<ProtectedRoute roles={["PATIENT"]}><HealthConsentGate><Chatbot /></HealthConsentGate></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
        <MobileBottomNav />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
