import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import ProtectedRoute from './components/auth/ProtectedRoute';
import GuestRoute from './components/auth/GuestRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import Landing from './pages/Landing';
import Pricing from './pages/Pricing';
import StarterPlan from './pages/StarterPlan';
import PublicLayout from './components/public/PublicLayout';
import Dashboard from './pages/Dashboard';
import Candidates from './pages/Candidates';
import CandidateDetails from './pages/CandidateDetails';
import Jobs from './pages/Jobs';
import CreateJob from './pages/CreateJob';
import JobDetails from './pages/JobDetails';
import ResumeScreening from './pages/ResumeScreening';
import AIAnalysisProgress from './pages/AIAnalysisProgress';
import AutomationSolutions from './pages/AutomationSolutions';
import HiringActivity from './pages/HiringActivity';
import Settings from './pages/Settings';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import AboutUs from './pages/company/AboutUs';
import ContactUs from './pages/company/ContactUs';
import { PRICING_ENABLED } from './config/site';
import LegalPage from './pages/legal/LegalPage';
import { PRIVACY, TERMS } from './pages/legal/content';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public pages (Pricing, Company): open to everyone, signed in or not */}
        <Route element={<PublicLayout />}>
          {PRICING_ENABLED && <Route path="/pricing" element={<Pricing />} />}
          {PRICING_ENABLED && <Route path="/pricing/starter" element={<StarterPlan />} />}
          <Route path="/about-us" element={<AboutUs />} />
          <Route path="/contact-us" element={<ContactUs />} />
          <Route path={PRIVACY.path} element={<LegalPage doc={PRIVACY} other={TERMS} />} />
          <Route path={TERMS.path} element={<LegalPage doc={TERMS} other={PRIVACY} />} />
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
    </BrowserRouter>
  );
}
