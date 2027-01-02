
import { lazy, Suspense, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import ProtectedRoute from './components/auth/ProtectedRoute';
import GuestRoute from './components/auth/GuestRoute';
import Landing from './pages/Landing';
import PublicLayout from './components/public/PublicLayout';
import AdminRoute from './components/admin/AdminRoute';
import { PRICING_ENABLED } from './config/site';
import {
  Login, Register, ThankYou, NotFound, Pricing, StarterPlan, AboutUs, ContactUs, PrivacyPage, TermsPage,
  ForgotPassword, ResetPassword, VerifyEmail, AcceptInvite, AiResumeScreeningSoftware,
  AiHighVolumeHiringSoftware, BlogIndex, BlogPost,
} from './lazyPages';

// Signed-in app pages and rarely-visited pages load on demand.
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
const AdminLayout = lazy(() => import('./components/admin/AdminLayout'));
const AdminOverview = lazy(() => import('./pages/admin/AdminOverview'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const AdminUserDetail = lazy(() => import('./pages/admin/AdminUserDetail'));
const AdminSubscriptions = lazy(() => import('./pages/admin/AdminSubscriptions'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));
const AdminSessions = lazy(() => import('./pages/admin/AdminSessions'));
const AdminBlog = lazy(() => import('./pages/admin/AdminBlog'));
const AdminBlogPost = lazy(() => import('./pages/admin/AdminBlogPost'));
const AdminBlogPreview = lazy(() => import('./pages/admin/AdminBlogPreview'));

function SessionExpiryRedirect() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const redirecting = useRef(false);

  useEffect(() => {
    const handleSessionExpired = () => {
      if (pathname === '/login' || redirecting.current) return;
      redirecting.current = true;
      navigate('/login', { replace: true, state: { from: pathname } });
    };
    window.addEventListener('hireai:session-expired', handleSessionExpired);
    return () => window.removeEventListener('hireai:session-expired', handleSessionExpired);
  }, [navigate, pathname]);

  useEffect(() => {
    if (pathname !== '/login') redirecting.current = false;
  }, [pathname]);

  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <SessionExpiryRedirect />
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

            <Route path="/features/ai-resume-screening-software" element={<AiResumeScreeningSoftware />} />
            <Route path="/solutions/ai-high-volume-hiring-software" element={<AiHighVolumeHiringSoftware />} />
            <Route path="/blog" element={<BlogIndex />} />
            <Route path="/blog/:slug" element={<BlogPost />} />
            <Route path="/about-us" element={<AboutUs />} />
            <Route path="/contact-us" element={<ContactUs />} />

            <Route path="/privacy-policy" element={<PrivacyPage />} />
            <Route path="/terms-and-conditions" element={<TermsPage />} />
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
          <Route path="/accept-invite" element={<AcceptInvite />} />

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

          {/* Admin Panel: Super Admins only (checked on the server) */}
          <Route element={<AdminRoute />}>
            <Route element={<PublicLayout />}>
              <Route path="/admin/blog/:id/preview" element={<AdminBlogPreview />} />
            </Route>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<AdminOverview />} />
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/users/:id" element={<AdminUserDetail />} />
              <Route path="/admin/subscriptions" element={<AdminSubscriptions />} />
              <Route path="/admin/sessions" element={<AdminSessions />} />
              <Route path="/admin/blog" element={<AdminBlog />} />
              <Route path="/admin/blog/:id" element={<AdminBlogPost />} />{/* id "new": a new post */}
              <Route path="/admin/settings" element={<AdminSettings />} />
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
