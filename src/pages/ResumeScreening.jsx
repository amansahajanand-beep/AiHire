import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, ChevronsUpDown, FileSearch, Megaphone, Sparkles, Info, Layers } from 'lucide-react';
import useClickOutside from '../hooks/useClickOutside';
import FileUploadZone from '../components/ui/FileUploadZone';
import UploadLimitModal from '../components/ui/UploadLimitModal';
import { fetchScreeningUsage, uploadResumesForScreening } from '../api/resume';
import MonthlyScreeningUsage from '../components/screening/MonthlyScreeningUsage';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchJobs } from '../store/slices/jobsSlice';
import { invalidateHiringData } from '../store';
import { formatFileSize } from '../utils/helpers';
import { getStoredUser } from '../api/config';
import { fetchMe } from '../api/auth';
import { planLabel, uploadLimits } from '../utils/planLimits';
import { getPlanInfo } from '../utils/planInfo';


// Rich job picker: same value / options / onChange contract as the previous dropdown.
function JobSelect({ value, jobs, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close, open);
  const current = jobs.find((j) => j.id === value);
  const row = (job) => (
    <>
      <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
        <Megaphone className="w-4 h-4" strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-ui font-semibold text-slate-900 truncate">{job.title}</span>
        <span className="block font-mono text-meta text-slate-500 mt-0.5 truncate">
          {job.jobCode} · {job.candidates || 0} candidates screened
        </span>
      </span>
    </>
  );
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center gap-3 text-left p-3 rounded-2xl border bg-white shadow-[0_1px_2px_rgba(18,18,28,0.04)] transition-colors ${
          open ? 'border-indigo-400 ring-2 ring-indigo-200' : 'border-slate-200 hover:border-slate-300'
        }`}
      >
        {current ? row(current) : <span className="flex-1 text-ui text-slate-500">Select a job</span>}
        <ChevronsUpDown className="w-4 h-4 text-slate-400 shrink-0" />
      </button>
      {open && (
        <ul
          role="listbox"
          className="absolute z-50 left-0 right-0 top-full mt-1.5 max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(18,18,28,0.18)]"
        >
          {jobs.map((job) => (
            <li
              key={job.id}
              role="option"
              aria-selected={job.id === value}
              onClick={() => {
                onChange(job.id);
                setOpen(false);
              }}
              className={`flex items-center gap-3 p-2.5 rounded-xl cursor-pointer hover:bg-indigo-50/70 ${job.id === value ? 'bg-indigo-50/60' : ''}`}
            >
              {row(job)}
              {job.id === value && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" strokeWidth={2.4} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// "Purchase Extra Profiles" goes to the existing Subscription & Billing page (Settings), where the quantity is entered.
const EXTRA_PROFILES_LINK = { to: '/settings?section=billing', state: { extraProfiles: true } };

export default function ResumeScreening() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const jobs = useAppSelector((s) => s.jobs.items);
  const jobsStatus = useAppSelector((s) => s.jobs.status);
  const [searchParams] = useSearchParams();
  const [selectedJob, setSelectedJob] = useState(searchParams.get('job') || '');
  const [files, setFiles] = useState([]);
  // Upload limits follow the plan the user is on (the stored account first, then the fresh copy from the server).
  const [plan, setPlan] = useState(getStoredUser()?.plan);
  useEffect(() => {
    fetchMe().then((u) => setPlan(u.plan)).catch(() => {});
  }, []);
  // Monthly "Profile screenings" used so far (from the server). It is polled while resumes are still being screened and
  // refreshed when the tab regains focus, so finished screenings show up without a page refresh.
  const [usage, setUsage] = useState(null);
  const loadUsage = useCallback(() => fetchScreeningUsage().then(setUsage).catch(() => {}), []);
  useEffect(() => {
    loadUsage();
    const onFocus = () => loadUsage();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loadUsage]);
  // Every 5 s while resumes are being screened, otherwise every 15 s (catches screenings started in another tab or device).
  const pollMs = usage?.pending ? 5000 : 15000;
  useEffect(() => {
    const t = setInterval(loadUsage, pollMs);
    return () => clearInterval(t);
  }, [pollMs, loadUsage]);
  const monthlyLimit = getPlanInfo(plan).screenings;
  const { maxFiles: MAX_FILES, totalMb: MAX_TOTAL_MB, docs: allowDocs } = uploadLimits(plan);
  // "Upload Limit Reached" popup: shown once, right after the last allowed resume is added (the count rises to the limit).
  // It is shown again only for a new batch, i.e. after the batch has been emptied.
  const [limitModal, setLimitModal] = useState(false);
  // What is left of this month's allowance (completed plus still-being-screened resumes already count). When it is fewer than
  // the per-scan limit, it becomes the cap for this batch, so more resumes than the account can still screen are never accepted.
  const monthlyLeft = typeof usage?.limit === 'number' && usage.remaining > 0 ? usage.remaining : null;
  const monthlyIsTheCap = monthlyLeft !== null && monthlyLeft < MAX_FILES;
  const uploadCap = monthlyIsTheCap ? monthlyLeft : MAX_FILES;
  const prevCount = useRef(0);
  const limitShown = useRef(false);
  useEffect(() => {
    const before = prevCount.current;
    prevCount.current = files.length;
    if (files.length === 0) limitShown.current = false;
    if (files.length === uploadCap && before < uploadCap && !limitShown.current) {
      limitShown.current = true;
      setLimitModal(true);
    }
  }, [files.length, uploadCap]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const jobOptions = (jobs || [])
    .filter((j) => j.status === 'Published' || j.status === 'Draft')
    .map((j) => ({ value: j.id, label: `${j.title} (${j.jobCode})` }));
  const loadingJobs = jobsStatus === 'loading' && jobOptions.length === 0;

  useEffect(() => {
    dispatch(fetchJobs()).catch(() => {});
  }, [dispatch]);

  useEffect(() => {
    if (!selectedJob && jobOptions[0]) setSelectedJob(jobOptions[0].value);
  }, [jobOptions, selectedJob]);

  const startInFlight = useRef(false);

  const handleStartAnalysis = async () => {
    if (startInFlight.current) return; // one request at a time, even if a fast double click lands before the button re-renders as disabled
    setError('');
    setResult(null);
    if (!selectedJob) {
      setError('Please select a job before uploading resumes.');
      return;
    }
    if (files.length === 0) {
      setError('Upload at least one resume.');
      return;
    }

    // More resumes selected than screenings left this month: nothing is sent, a popup says how many are left instead.
    if (typeof usage?.remaining === 'number' && files.length > usage.remaining) {
      setShortModal(true);
      return;
    }

    startInFlight.current = true;
    setUploading(true);
    try {
      const realFiles = files.map((f) => f.file).filter(Boolean);
      const response = await uploadResumesForScreening({
        jobId: selectedJob,
        files: realFiles,
      });
      setResult(response);
      invalidateHiringData(dispatch);
      navigate('/ai-analysis', {
        state: {
          fileCount: realFiles.length,
          jobId: selectedJob,
          uploadResult: response,
        },
      });
      return; // keep the "in flight" lock: the next page loads lazily, and a second click on this one must not upload the batch again
    } catch (err) {
      if (/profile screenings left this month/.test(err.message || '')) setShortModal(true); // the server's "selected N resumes" refusal: shown as a popup
      else setError(err.message || 'Upload / screening request failed');
      if (/used all \d+ profile screenings/.test(err.message || '')) setMonthlyModal(true);
      loadUsage();
    }
    startInFlight.current = false;
    setUploading(false);
  };

  const selectableJobs = (jobs || []).filter((j) => j.status === 'Published' || j.status === 'Draft');
  const selectedJobObj = selectableJobs.find((j) => j.id === selectedJob);
  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
  const estMinutes = Math.max(1, Math.ceil((files.length * 30) / 60));
  const step = uploading ? 3 : files.length > 0 ? 2 : 1;
  const allowanceUsedUp = typeof usage?.limit === 'number' && usage.remaining <= 0;
  // Really used up (completed screenings), as opposed to merely reserved by resumes that are still being screened.
  const allowanceExhausted = typeof usage?.limit === 'number' && usage.used >= usage.limit;
  // "Monthly Limit Reached" popup: opens once when the monthly allowance is used up (on arrival or live, right after the
  // last screening finishes) and again if an upload is refused for that reason. It re-arms when the allowance frees up.
  const [monthlyModal, setMonthlyModal] = useState(false);
  const [shortModal, setShortModal] = useState(false); // more resumes selected than screenings left this month
  const monthlyShownRef = useRef(false);
  useEffect(() => {
    if (allowanceExhausted && !monthlyShownRef.current) {
      monthlyShownRef.current = true;
      setMonthlyModal(true);
    } else if (!allowanceExhausted && usage) {
      monthlyShownRef.current = false;
    }
  }, [allowanceExhausted, usage]);
  const monthlyResets = usage?.period_end
    ? new Date(String(usage.period_end).endsWith('Z') ? usage.period_end : `${usage.period_end}Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';
  const canBuyExtra = ['Starter', 'Growth'].includes(planLabel(plan));
  const canStart = !uploading && selectedJob && files.length > 0 && !allowanceUsedUp;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-lg bg-indigo-50 text-meta font-medium text-indigo-700">
            <FileSearch className="w-3 h-3" /> AI Screening
          </span>
          <h1 className="mt-3 font-bold text-slate-900 tracking-tight">AI Resume Screening</h1>
          <p className="page-subtitle">Select a job, upload resumes, and send them for AI screening.</p>
        </div>
        <ol className="flex items-center gap-1 self-start lg:self-auto overflow-x-auto max-w-full rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-[0_1px_2px_rgba(18,18,28,0.04)] text-meta font-medium">
          {['Select job', 'Upload resumes', 'AI analysis'].map((label, i) => (
            <li key={label} className="flex items-center gap-1">
              <span className={`inline-flex items-center gap-2 h-8 pl-1.5 pr-3 rounded-xl ${step === i + 1 ? 'bg-indigo-50 text-slate-900' : 'text-slate-500'}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-meta font-semibold ${step === i + 1 ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}>{i + 1}</span>
                <span className="whitespace-nowrap">{label}</span>
              </span>
              {i < 2 && <span className="text-slate-300 px-0.5">›</span>}
            </li>
          ))}
        </ol>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <section data-tour="screen-job" className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
            <h2 className="flex items-center gap-2.5 card-title mb-4">
              <span className="font-mono text-meta font-semibold text-indigo-600 bg-indigo-50 rounded-md px-1.5 py-1">01</span>
              Select Job Position
            </h2>
            {loadingJobs ? (
              <p className="text-ui text-slate-500">Loading jobs from dashboard...</p>
            ) : jobOptions.length === 0 ? (
              <p className="text-ui text-amber-600">No jobs found. Create a job first, then upload resumes.</p>
            ) : (
              <JobSelect value={selectedJob} jobs={selectableJobs} onChange={setSelectedJob} />
            )}
          </section>

          <section data-tour="screen-upload" className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
            <h2 className="flex items-center gap-2.5 card-title mb-4">
              <span className="font-mono text-meta font-semibold text-indigo-600 bg-indigo-50 rounded-md px-1.5 py-1">02</span>
              <span>Upload Resumes <span className="font-normal text-slate-500">(Max {uploadCap})</span></span>
            </h2>
            <FileUploadZone notice={error} files={files} onFilesChange={setFiles} maxFiles={uploadCap} maxTotalSize={MAX_TOTAL_MB * 1024 * 1024} allowDocs={allowDocs} blocked={allowanceUsedUp} onLimitReached={() => (allowanceUsedUp ? setMonthlyModal(true) : setLimitModal(true))} />
          </section>

          {result && (
            <div className="text-ui text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3">
              Submitted to screening engine. Job: {result.job_code}
            </div>
          )}
        </div>

        <div className="space-y-4 min-w-0 xl:sticky xl:top-[76px]">
          <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(18,18,28,0.04)] overflow-hidden">
            <div className="p-5">
              <p className="flex items-center gap-2 eyebrow text-indigo-700!">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-50"><Layers className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden /></span> SCREENING BATCH
              </p>
              <p className="mt-3 flex items-baseline gap-1.5">
                <span className="text-meta text-slate-600">Uploaded:</span>
                <span className="text-kpi font-bold tracking-tight tabular-nums text-slate-900 leading-none">{files.length}</span>
                <span className="text-ui text-slate-500">/ {uploadCap}</span>
              </p>
              <div className="mt-3 grid grid-cols-10 gap-1">
                {Array.from({ length: 10 }).map((_, i) => (
                  <span key={i} className={`h-1.5 rounded-full ${i < Math.ceil((files.length / uploadCap) * 10) ? 'bg-indigo-600' : 'bg-slate-200'}`} />
                ))}
              </div>
              <dl className="mt-5 space-y-3 text-meta">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Job</dt>
                  <dd className="font-medium text-slate-900 truncate">{selectedJobObj ? selectedJobObj.title : '—'}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Total size</dt>
                  <dd className="font-mono text-meta text-slate-900">{formatFileSize(totalBytes)} / {MAX_TOTAL_MB} MB</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Est. time</dt>
                  <dd className="font-mono text-meta text-slate-900">{files.length ? `~${estMinutes} min` : '–'}</dd>
                </div>
              </dl>
            </div>
            <div className="border-t border-slate-100 bg-slate-50/50 p-5">
              <button
                data-tour="screen-start"
                onClick={handleStartAnalysis}
                disabled={!canStart}
                className="btn-3d btn-primary-3d w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-200 disabled:cursor-not-allowed text-white text-ui font-semibold disabled:shadow-none"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {uploading ? 'Submitting to screening engine...' : 'Start AI Analysis'}
              </button>
              {files.length === 0 && <p className="text-meta text-slate-500 text-center mt-3">Upload at least one resume to begin</p>}
            </div>
          </div>

          <MonthlyScreeningUsage
            usage={usage}
            fallbackLimitText={monthlyLimit?.text}
            showUpgrade={planLabel(plan) !== 'Enterprise'}
            allowExtra={['Starter', 'Growth'].includes(planLabel(plan))}
            extraLink={EXTRA_PROFILES_LINK}
            allowUpgrade={planLabel(plan) !== 'Growth'}
          />

          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200/70 bg-amber-50/60 p-3.5 text-meta text-amber-900/80">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600" />
            AI-generated results may be inaccurate. Please verify before making hiring decisions.
          </div>
        </div>
      </div>
      <UploadLimitModal
        open={shortModal}
        title="Not Enough Screenings Left"
        count={usage?.remaining ?? 0}
        limit={usage?.limit ?? 0}
        planName={planLabel(plan)}
        message={`Your ${usage?.remaining ?? 0} resume ${usage?.remaining === 1 ? 'screening is' : 'screenings are'} remaining out of ${usage?.limit ?? ''} for this month. You selected ${files.length} ${files.length === 1 ? 'resume' : 'resumes'}.`}
        detail={`Remove some resumes, ${planLabel(plan) === 'Growth' ? 'purchase extra profiles' : canBuyExtra ? 'upgrade your plan or purchase extra profiles' : 'upgrade your plan'}.`}
        upgrade={planLabel(plan) !== 'Growth'}
        extra={canBuyExtra ? EXTRA_PROFILES_LINK : null}
        onClose={() => setShortModal(false)}
      />
      <UploadLimitModal
        open={monthlyModal}
        title="Monthly Limit Reached"
        count={usage?.used ?? 0}
        limit={usage?.limit ?? 0}
        planName={planLabel(plan)}
        message={`You've used all ${usage?.limit ?? ''} profile screenings for this month on the ${planLabel(plan)} Plan.`}
        detail={`${monthlyResets ? `Your allowance resets on ${monthlyResets}. ` : ''}${planLabel(plan) === 'Growth' ? 'Purchase extra profiles' : canBuyExtra ? 'Upgrade your plan or purchase extra profiles' : 'Upgrade your plan'} to screen more profiles.`}
        upgrade={planLabel(plan) !== 'Growth'}
        extra={canBuyExtra ? EXTRA_PROFILES_LINK : null}
        onClose={() => setMonthlyModal(false)}
      />
      <UploadLimitModal
        open={limitModal}
        count={monthlyIsTheCap ? usage.limit - usage.remaining : files.length}
        limit={monthlyIsTheCap ? usage.limit : MAX_FILES}
        planName={planLabel(plan)}
        title={monthlyIsTheCap ? 'Screenings Left This Month' : undefined}
        message={monthlyIsTheCap ? `Your ${monthlyLeft} resume ${monthlyLeft === 1 ? 'screening is' : 'screenings are'} remaining out of ${usage.limit} for this month.` : planLabel(plan) === 'Free' && monthlyLeft !== null ? `You have only ${monthlyLeft} resume screenings left out of ${usage.limit} this month. The Free Plan allows ${MAX_FILES} resumes per batch.` : undefined}
        detail={monthlyIsTheCap ? (planLabel(plan) === 'Growth' ? 'Purchase extra profiles to screen more resumes.' : canBuyExtra ? 'Upgrade your plan or purchase extra profiles to screen more resumes.' : 'Upgrade your plan to screen more resumes.') : planLabel(plan) === 'Enterprise' ? undefined : 'Upgrade your plan to upload more resumes.'}
        upgrade={planLabel(plan) !== 'Enterprise' && !(monthlyIsTheCap && planLabel(plan) === 'Growth')}
        extra={monthlyIsTheCap && canBuyExtra ? EXTRA_PROFILES_LINK : null}
        onClose={() => setLimitModal(false)} />
    </div>
  );
}
