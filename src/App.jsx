
import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoute from './components/auth/ProtectedRoute';
import GuestRoute from './components/auth/GuestRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import ThankYou from './pages/ThankYou';
import Landing from './pages/Landing';
import NotFound from './pages/NotFound';
import Pricing from './pages/Pricing';
import StarterPlan from './pages/StarterPlan';
import PublicLayout from './components/public/PublicLayout';
import { PRICING_ENABLED } from './config/site';
import LegalPage from './pages/legal/LegalPage';
import { PRIVACY, TERMS } from './pages/legal/content';

// Signed-in app pages and rarely-visited pages load on demand.
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));
const AboutUs = lazy(() => import('./pages/company/AboutUs'));
const ContactUs = lazy(() => import('./pages/company/ContactUs'));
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

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          {/* Public pages */}
          <Route element={<PublicLayout />}>
            {PRICING_ENABLED && (
              <Route path="/pricing" element={<Pricing />} />
            )}

            {PRICING_ENABLED && (
              <Route path="/pricing/starter" element={<StarterPlan />} />
            )}

            <Route path="/about-us" element={<AboutUs />} />
            <Route path="/contact-us" element={<ContactUs />} />

            <Route
              path={PRIVACY.path}
              element={
                <LegalPage
                  doc={PRIVACY}
                  other={TERMS}
                  noSchema
                  noKeywords
                  nofollowMail
                />
              }
            />

            <Route
              path={TERMS.path}
              element={
                <LegalPage
                  doc={TERMS}
                  other={PRIVACY}
                  noSchema
                  noKeywords
                  nofollowMail
                />
              }
            />
          </Route>

          {/* Guest-only pages */}
          <Route element={<GuestRoute />}>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<Landing />} />
            </Route>

            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/thank-you" element={<ThankYou />} />
          </Route>

          {/* Authentication pages */}
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />

          {/* Protected application pages */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/candidates" element={<Candidates />} />
              <Route
                path="/candidates/:id"
                element={<CandidateDetails />}
              />
              <Route path="/jobs" element={<Jobs />} />
              <Route path="/jobs/create" element={<CreateJob />} />
              <Route path="/jobs/:id" element={<JobDetails />} />
              <Route
                path="/resume-screening"
                element={<ResumeScreening />}
              />
              <Route
                path="/ai-analysis"
                element={<AIAnalysisProgress />}
              />
              <Route
                path="/automation"
                element={<AutomationSolutions />}
              />
              <Route
                path="/hiring-activity"
                element={<HiringActivity />}
              />
              <Route path="/settings" element={<Settings />} />
            </Route>
          </Route>

          {/* Unknown URLs display the custom 404 page */}
          <Route element={<PublicLayout />}>
  <Route path="*" element={<NotFound />} />
</Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
