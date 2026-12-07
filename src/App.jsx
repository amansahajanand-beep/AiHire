import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/auth/ProtectedRoute';
import GuestRoute from './components/auth/GuestRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import Landing from './pages/Landing';
import Pricing from './pages/Pricing';
import StarterPlan from './pages/StarterPlan';
import PublicLayout from './components/public/PublicLayout';
import { PRICING_ENABLED } from './config/site';
import LegalPage from './pages/legal/LegalPage';
import { PRIVACY, TERMS } from './pages/legal/content';

// Signed-in app pages (dashboard, charts, PDF reports) and rarely-visited pages load on demand, so the home page
// does not download or run their code (recharts, jsPDF, ...).
const AppLayout = lazy(() => import('./components/layout/AppLayout'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Candidates = lazy(() => import('./pages/Candidates'));
const CandidateDetails = lazy(() => import('./pages/CandidateDetails'));
const Jobs = lazy(() => import('./pages/Jobs'));
const CreateJob = lazy(() => import('./pages/CreateJob'));
const JobDetails = lazy(() => import('./pages/JobDetails'));
const ResumeScreening = lazy(() => import('./pages/ResumeScreening'));
const AIAnalysisProgress = lazy(() => import('./pages/AIAnalysisProgress'));
const AutomationSolutions = lazy(() => import('./pages/AutomationSolutions'));
const HiringActivity = lazy(() => import('./pages/HiringActivity'));
const Settings = lazy(() => import('./pages/Settings'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const AboutUs = lazy(() => import('./pages/company/AboutUs'));
const ContactUs = lazy(() => import('./pages/company/ContactUs'));

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
      <Routes>
        {/* Public pages (Pricing, Company): open to everyone, signed in or not */}
        <Route element={<PublicLayout />}>
          {PRICING_ENABLED && <Route path="/pricing" element={<Pricing />} />}
          {PRICING_ENABLED && <Route path="/pricing/starter" element={<StarterPlan />} />}
          <Route path="/about-us" element={<AboutUs />} />
          <Route path="/contact-us" element={<ContactUs />} />
          <Route path={PRIVACY.path} element={<LegalPage doc={PRIVACY} other={TERMS} noSchema noKeywords nofollowMail />} />
          <Route path={TERMS.path} element={<LegalPage doc={TERMS} other={PRIVACY} noSchema noKeywords nofollowMail />} />
        </Route>

        <Route element={<GuestRoute />}>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Landing />} />
          </Route>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>


        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/candidates" element={<Candidates />} />
            <Route path="/candidates/:id" element={<CandidateDetails />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/jobs/create" element={<CreateJob />} />
            <Route path="/jobs/:id" element={<JobDetails />} />
            <Route path="/resume-screening" element={<ResumeScreening />} />
            <Route path="/ai-analysis" element={<AIAnalysisProgress />} />
            <Route path="/automation" element={<AutomationSolutions />} />
            <Route path="/hiring-activity" element={<HiringActivity />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
