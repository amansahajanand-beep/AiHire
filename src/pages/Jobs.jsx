import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  MoreHorizontal,
  Users,
  Send,
  FileEdit,
  XCircle,
  Eye,
  Pencil,
  PauseCircle,
  Trash2,
  Download,
  Code2,
  Briefcase,
  Building2,
  Clock3,
  CalendarDays,
  MapPin,
  FileText,
  ArrowRight,
} from 'lucide-react';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { JobListSkeleton } from '../components/ui/Skeleton';
import SearchInput from '../components/ui/SearchInput';
import FilterDropdown from '../components/ui/FilterDropdown';
import useJobs from '../hooks/useJobs';
import usePlanUsage from '../hooks/usePlanUsage';
import UploadLimitModal from '../components/ui/UploadLimitModal';
import { getPlanInfo } from '../utils/planInfo';
import { planLabel } from '../utils/planLimits';
import { useAppSelector } from '../store/hooks';
import { getStatusColor, formatDate, parseServerDate } from '../utils/helpers';
import { downloadCsv } from '../utils/csv';

const tabs = ['All Jobs', 'Published', 'Draft', 'Closed', 'On Hold'];

// Card edge: the same brand-coloured left edge and border on every job card, whatever its status (the status badge tells them apart).
const CARD_EDGE = 'border-indigo-200/80 shadow-[inset_3px_0_0_0_#6B47E6,0_1px_2px_rgba(18,18,28,0.04)]';
const STATUS_CARD = { Published: CARD_EDGE, 'On Hold': CARD_EDGE, Draft: CARD_EDGE, Closed: CARD_EDGE };
const CARD_DEFAULT = 'border-slate-200/80 shadow-[0_1px_2px_rgba(18,18,28,0.04)]';

const sortOptions = [
  { value: 'newest', label: 'Sort by: Newest' },
  { value: 'oldest', label: 'Sort by: Oldest' },
  { value: 'title-asc', label: 'Sort by: Job Title A-Z' },
  { value: 'title-desc', label: 'Sort by: Job Title Z-A' },
];

function createdTime(job) {
  const t = parseServerDate(job.createdOn).getTime();
  return Number.isNaN(t) ? null : t;
}

const MENU_WIDTH = 208;

// What the confirmation dialog says before a job's status is changed (one entry per status the menu can move a job to).
const STATUS_CONFIRM = {
  Published: { title: 'Publish Job?', message: 'Are you sure you want to publish this job?' },
  Draft: { title: 'Move to Draft?', message: 'Are you sure you want to move this job to Draft?' },
  Closed: { title: 'Close Job?', message: 'Are you sure you want to close this job?' },
  'On Hold': { title: 'Put Job On Hold?', message: 'Are you sure you want to put this job on hold?' },
};

const statusActions = [
  { status: 'Published', label: 'Publish', icon: Send },
  { status: 'Draft', label: 'Move to Draft', icon: FileEdit },
  { status: 'Closed', label: 'Close Job', icon: XCircle },
  { status: 'On Hold', label: 'On Hold', icon: PauseCircle },
];

function MenuItem({ icon: Icon, label, onClick, danger, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-ui text-left disabled:opacity-50 ${
        danger ? 'text-red-600 hover:bg-red-50' : 'text-slate-700 hover:bg-slate-50'
      }`}
    >
      <Icon className="w-4 h-4 shrink-0" />
      {label}
    </button>
  );
}

export default function Jobs() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { jobs, loading, error, updateJob, removeJob } = useJobs();
  const candidates = useAppSelector((s) => s.candidates.lists['all::all']?.items);
  const { plan } = usePlanUsage();
  const jobLimit = getPlanInfo(plan).jobs; // from the Pricing page's "Create jobs" row (Free 1, Starter 10, Growth 20, Enterprise unlimited)
  const jobCap = jobLimit && !jobLimit.unlimited ? jobLimit.value : null;
  const atJobLimit = jobCap !== null && jobs.length >= jobCap;
  const [limitModal, setLimitModal] = useState(false);
  // A link can open a filtered list: ?status=Published picks that tab, ?applicants=none keeps only jobs nobody has applied to
  // (the Dashboard's "Needs Your Attention"). Both are ignored when they don't match a real tab or value.
  const [activeTab, setActiveTab] = useState(() => (tabs.includes(searchParams.get('status')) ? searchParams.get('status') : 'All Jobs'));
  const [noApplicantsOnly, setNoApplicantsOnly] = useState(() => searchParams.get('applicants') === 'none');
  const clearNoApplicants = () => {
    setNoApplicantsOnly(false);
    setSearchParams((prev) => { const next = new URLSearchParams(prev); next.delete('applicants'); return next; }, { replace: true });
  };
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [menu, setMenu] = useState(null);
  // A status change waits here ({ job, status }) until the user confirms; nothing is sent before that.
  const [statusTarget, setStatusTarget] = useState(null);
  const [statusChanging, setStatusChanging] = useState(false);
  const [statusError, setStatusError] = useState('');
  const statusInFlight = useRef(false);
  const [notice, setNotice] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const displayJobs = useMemo(() => {
    const byTab = activeTab === 'All Jobs' ? jobs : jobs.filter((j) => j.status === activeTab);
    const tabJobs = noApplicantsOnly ? byTab.filter((j) => !(j.candidates > 0)) : byTab;
    // Every space-separated word must appear in the title, job ID or another job field (case-insensitive).
    const terms = search.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = terms.length === 0
      ? tabJobs
      : tabJobs.filter((j) => {
        const haystack = [j.title, j.jobCode, j.id, j.department, j.location, j.employmentType, j.status]
          .map((v) => String(v ?? '').toLowerCase())
          .join(' ');
        return terms.every((term) => haystack.includes(term));
      });
    return [...matches].sort((a, b) => {
      if (sortBy === 'title-asc') return String(a.title || '').localeCompare(String(b.title || ''), undefined, { sensitivity: 'base' });
      if (sortBy === 'title-desc') return String(b.title || '').localeCompare(String(a.title || ''), undefined, { sensitivity: 'base' });
      const ta = createdTime(a);
      const tb = createdTime(b);
      if (ta == null && tb == null) return 0;
      if (ta == null) return 1; // jobs without a date go last
      if (tb == null) return -1;
      return sortBy === 'oldest' ? ta - tb : tb - ta;
    });
  }, [jobs, activeTab, search, sortBy, noApplicantsOnly]);
  const menuJob = menu ? jobs.find((j) => j.id === menu.jobId) : null;

  const shortlistedByJob = useMemo(() => {
    const counts = {};
    (candidates || []).forEach((c) => {
      const isShortlisted = /shortlist/i.test(String(c.status || '')) || c.humanEvaluation === 'Shortlisted';
      if (!isShortlisted) return;
      const job = jobs.find((j) => j.id === c.jobId || (c.job && j.title === c.job));
      if (job) counts[job.id] = (counts[job.id] || 0) + 1;
    });
    return counts;
  }, [candidates, jobs]);
  const tabCount = (tab) => (tab === 'All Jobs' ? jobs.length : jobs.filter((j) => j.status === tab).length);

  useEffect(() => {
    if (!menu) return undefined;
    const close = () => setMenu(null);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [menu]);

  // Coming back from "Create Job": show the limit popup if that job used the last slot.
  useEffect(() => {
    if (!location.state?.jobCreated || loading) return;
    if (atJobLimit) setLimitModal(true);
    navigate(location.pathname, { replace: true, state: location.state?.notice ? { notice: location.state.notice } : null });
  }, [location, navigate, atJobLimit, loading]);

  useEffect(() => {
    if (!location.state?.notice) return;
    setNotice({ type: 'success', text: location.state.notice });
    navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  const openMenu = (event, jobId) => {
    if (menu?.jobId === jobId) {
      setMenu(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const estimatedHeight = 330;
    const openUp = rect.bottom + estimatedHeight > window.innerHeight && rect.top > estimatedHeight;
    setMenu({
      jobId,
      left: Math.max(8, rect.right - MENU_WIDTH),
      top: openUp ? undefined : rect.bottom + 4,
      bottom: openUp ? window.innerHeight - rect.top + 4 : undefined,
    });
  };

  // Picking a status in the menu only opens the confirmation; the job is not touched until Confirm.
  const requestStatusChange = (job, status) => {
    setMenu(null);
    if (job.status === status) return; // already that status: nothing to confirm
    setStatusError('');
    setStatusTarget({ job, status });
  };

  const closeStatusDialog = () => {
    if (statusInFlight.current) return;
    setStatusTarget(null);
    setStatusError('');
  };

  const confirmStatusChange = async () => {
    if (!statusTarget || statusInFlight.current) return; // one request at a time, even on a fast double click
    statusInFlight.current = true;
    setStatusChanging(true);
    setStatusError('');
    const { job, status } = statusTarget;
    try {
      await updateJob(job.id, { status }); // resolves only once the backend has saved it
      setNotice({ type: 'success', text: `"${job.title}" moved to ${status}` });
      setStatusTarget(null);
    } catch (err) {
      // The status was not changed: say so here and let the user retry or cancel.
      setStatusError(err?.message || 'Failed to update the job status');
    } finally {
      statusInFlight.current = false;
      setStatusChanging(false);
    }
  };

  const deleteJob = (job) => {
    setMenu(null);
    setDeleteError('');
    setDeleteTarget(job);
  };

  const closeDeleteDialog = () => {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError('');
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await removeJob(deleteTarget.id);
      setNotice({ type: 'success', text: `"${deleteTarget.title}" deleted` });
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err?.message || 'Failed to delete job');
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    if (!statusTarget) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !statusInFlight.current) {
        setStatusTarget(null);
        setStatusError('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [statusTarget]);

  useEffect(() => {
    if (!deleteTarget) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !deleting) {
        setDeleteTarget(null);
        setDeleteError('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deleteTarget, deleting]);

  const viewJob = (job) => {
    setMenu(null);
    navigate(`/jobs/${encodeURIComponent(job.id)}`);
  };

  const editJob = (job) => {
    setMenu(null);
    navigate(`/jobs/create?edit=${encodeURIComponent(job.id)}`);
  };

  // Exports exactly what the table shows (current tab + search)
  const handleDownloadCsv = () => {
    const header = ['Job ID', 'Job Title', 'Location', 'Candidates', 'Avg Match Score', 'Status', 'Created On'];
    const rows = displayJobs.map((job) => [
      job.jobCode || '',
      job.title,
      job.location || '',
      job.candidates,
      job.avgScore > 0 ? `${job.avgScore}%` : '',
      job.status,
      formatDate(job.createdOn),
    ]);
    downloadCsv([header, ...rows], 'jobs.csv');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-lg bg-indigo-50 text-meta font-medium text-indigo-700">
            <Briefcase className="w-3 h-3" /> Jobs
          </span>
          <h1 className="mt-3 font-bold text-slate-900 tracking-tight">Jobs</h1>
          <p className="page-subtitle">Manage and view all your job postings.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {jobLimit && (
            <span
              data-job-counter
              title={`Jobs created on your ${planLabel(plan)} plan`}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-ui font-medium tabular-nums whitespace-nowrap shrink-0 ${
                atJobLimit ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" strokeWidth={1.8} />
              {jobs.length} / {jobLimit.unlimited ? 'Unlimited' : jobCap}
            </span>
          )}
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={displayJobs.length === 0}
            className="btn-3d btn-secondary-3d inline-flex items-center gap-2 px-3.5 h-9 bg-white border border-slate-200 rounded-xl text-ui font-medium whitespace-nowrap text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.8} />
            Download CSV
          </button>
          <button
            data-tour="jobs-create"
            onClick={() => (atJobLimit ? setLimitModal(true) : navigate('/jobs/create'))}
            className="btn-3d btn-primary-3d inline-flex items-center gap-2 px-4 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-ui font-semibold"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.4} /> Create Job
          </button>
        </div>
      </div>

      <div data-tour="jobs-tabs" className="border-b border-slate-200/80 overflow-x-auto">
        <div className="flex gap-1 min-w-max">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`inline-flex items-center gap-2 px-3 pb-3 pt-1 text-ui font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${
                activeTab === tab
                  ? 'border-indigo-600 text-indigo-700 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {/* The bold copy is invisible; it reserves the bold width so the tabs do not shift when one is selected. */}
              <span className="inline-grid">
                <span aria-hidden="true" className="invisible col-start-1 row-start-1 font-bold">{tab}</span>
                <span className="col-start-1 row-start-1">{tab}</span>
              </span>
              <span className={`min-w-[22px] px-1.5 py-0.5 rounded-md text-meta font-semibold leading-none tabular-nums text-center ${activeTab === tab ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-200/70 text-slate-800'}`}>
                {tabCount(tab)}
              </span>
            </button>
          ))}
        </div>
      </div>

      {noApplicantsOnly && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-2.5 text-ui text-indigo-800">
          <span>
            Showing <strong className="font-semibold">jobs with no applicants</strong>: {displayJobs.length} {displayJobs.length === 1 ? 'job' : 'jobs'}
          </span>
          <button
            type="button"
            onClick={clearNoApplicants}
            className="ml-auto inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-meta font-medium text-indigo-700 hover:bg-indigo-100"
          >
            Show all jobs
          </button>
        </div>
      )}

      <div data-tour="jobs-search" className="flex flex-col sm:flex-row gap-3">
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by job title or job ID..."
          className="flex-1"
        />
        <FilterDropdown value={sortBy} options={sortOptions} onChange={setSortBy} highlighted={sortBy !== 'newest'} className="sm:w-56" />
      </div>

      {loading ? (
        <JobListSkeleton count={4} label="Loading jobs" />
      ) : error ? (
        <div className="p-8 text-center text-ui text-red-600">{error.message || 'Failed to load jobs'}</div>
      ) : (
        <div className="@container space-y-3">
          {displayJobs.length === 0 && search.trim() && (
            <div className="rounded-2xl border border-slate-200/80 bg-white py-10 px-4 text-center text-ui text-slate-500">
              No jobs match your search.
            </div>
          )}

          {displayJobs.map((job, index) => {
            const canScreen = job.status === 'Published' || job.status === 'Draft';
            const Icon = index % 2 === 0 ? Code2 : Briefcase;
            const tint = index % 2 === 0 ? 'bg-indigo-50 text-indigo-600' : 'bg-blue-50 text-blue-600';
            return (
              <div
                key={job.id}
                data-tour={index === 0 ? 'jobs-first' : undefined}
                // A click on empty space in the card opens the job; the title, buttons and menu keep their own actions (the title is the keyboard path).
                onClick={(e) => {
                  if (!e.target.closest('button, a, input, select, textarea, [role="menu"]')) viewJob(job);
                }}
                className={`card-interactive cursor-pointer rounded-2xl border ${STATUS_CARD[job.status] || CARD_DEFAULT} bg-white p-4 grid grid-cols-1 gap-4 @5xl:grid-cols-[minmax(0,1fr)_auto] @5xl:items-center @5xl:gap-8 @5xl:min-h-[82px]`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tint}`}>
                    <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <button
                        type="button"
                        onClick={() => viewJob(job)}
                        className="tap-target text-heading font-semibold tracking-tight text-slate-900 hover:text-indigo-700 text-left break-words min-w-0"
                      >
                        {job.title}
                      </button>
                      <Badge className={`gap-1.5 !rounded-md !text-meta ${getStatusColor(job.status)}`}>
                        <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
                        {job.status}
                      </Badge>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-meta text-slate-500">
                      <span className="font-mono text-meta text-slate-500">{job.jobCode || '—'}</span>
                      {job.department && (
                        <span className="inline-flex items-center gap-1.5"><Building2 className="w-3 h-3 text-slate-400" />{job.department}</span>
                      )}
                      {job.employmentType && (
                        <span className="inline-flex items-center gap-1.5"><Clock3 className="w-3 h-3 text-slate-400" />{job.employmentType}</span>
                      )}
                      {job.location && (
                        <span className="inline-flex items-center gap-1.5"><MapPin className="w-3 h-3 text-slate-400" />{job.location}</span>
                      )}
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="w-3 h-3 text-slate-400" />
                        {job.status === 'Published' ? 'Published' : 'Created'} {job.createdOn ? formatDate(job.createdOn) : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-slate-100 pt-3.5 @5xl:flex-nowrap @5xl:border-t-0 @5xl:pt-0 @5xl:gap-8">
                <div className="flex flex-wrap items-center gap-x-7 gap-y-3 @5xl:grid @5xl:grid-cols-[84px_84px_136px] @5xl:gap-x-0">
                  <div>
                    <p className="text-meta text-slate-500">Candidates</p>
                    <p className="text-kpi font-semibold tracking-tight tabular-nums text-slate-900 leading-tight">{job.candidates}</p>
                  </div>
                  <div>
                    <p className="text-meta text-slate-500">Shortlisted</p>
                    <p className="text-kpi font-semibold tracking-tight tabular-nums text-slate-900 leading-tight">{shortlistedByJob[job.id] || 0}</p>
                  </div>
                  <div className="@5xl:w-[136px]">
                    <p className="text-meta text-slate-500">Avg. Match</p>
                    {job.avgScore > 0 ? (
                      <p className="text-kpi font-semibold tracking-tight tabular-nums text-slate-900 leading-tight">{job.avgScore}%</p>
                    ) : (
                      <p className="text-kpi font-semibold text-slate-300 leading-tight">—</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 shrink-0 ml-auto @5xl:ml-0 @5xl:w-[252px]">
                  {canScreen && (
                    <button
                      type="button"
                      onClick={() => navigate(`/resume-screening?job=${job.id}`)}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white text-meta font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <FileText className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.8} />
                      Screen
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate(`/candidates?job=${job.id}`)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-indigo-50 border border-indigo-100 text-meta font-medium text-indigo-700 hover:bg-indigo-100"
                  >
                    Candidates <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => openMenu(e, job.id)}
                    aria-label={`Actions for ${job.title}`}
                    className={`w-8 h-8 inline-flex items-center justify-center rounded-lg ${
                      menu?.jobId === job.id
                        ? 'text-slate-700 bg-slate-100'
                        : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => (atJobLimit ? setLimitModal(true) : navigate('/jobs/create'))}
            className="w-full flex items-center gap-3.5 rounded-2xl border border-dashed border-slate-300 bg-white/50 p-4 text-left hover:border-indigo-300 hover:bg-indigo-50/30 transition-colors"
          >
            <span className="w-11 h-11 rounded-xl border border-slate-200 bg-white flex items-center justify-center shrink-0">
              <Plus className="w-4 h-4 text-slate-600" strokeWidth={1.8} />
            </span>
            <span>
              <span className="block text-ui font-semibold text-slate-900">Create a new job</span>
              <span className="block text-meta text-slate-500 mt-0.5">Add a job posting to start screening candidates.</span>
            </span>
          </button>

          <p className="text-meta text-slate-500 pt-1">
            Showing {displayJobs.length === 0 ? 0 : 1} to {displayJobs.length} of {displayJobs.length} jobs.
          </p>
        </div>
      )}

      {menu && menuJob && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenu(null)} />
          <div
            className="fixed z-50 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5"
            style={{ left: menu.left, top: menu.top, bottom: menu.bottom, width: MENU_WIDTH }}
          >
            <MenuItem icon={Eye} label="View Job" onClick={() => viewJob(menuJob)} />
            <MenuItem icon={Pencil} label="Edit Job" onClick={() => editJob(menuJob)} />
            <MenuItem
              icon={Users}
              label="View Candidates"
              onClick={() => navigate(`/candidates?job=${menuJob.id}`)}
            />
            <div className="my-1.5 border-t border-slate-100" />
            {statusActions
              .filter((a) => a.status !== menuJob.status)
              .map((a) => (
                <MenuItem
                  key={a.status}
                  icon={a.icon}
                  label={a.label}
                  disabled={statusChanging}
                  onClick={() => requestStatusChange(menuJob, a.status)}
                />
              ))}
            {/* "Delete Job" is temporarily hidden: restore the divider and this item to re-enable it.
            <div className="my-1.5 border-t border-slate-100" />
            <MenuItem icon={Trash2} label="Delete Job" danger disabled={statusChanging} onClick={() => deleteJob(menuJob)} />
            */}
          </div>
        </>
      )}

      {statusTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={closeStatusDialog}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="status-dialog-title"
            aria-describedby="status-dialog-message"
            className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-slate-200 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="status-dialog-title" className="dialog-title">
              {STATUS_CONFIRM[statusTarget.status]?.title || 'Change status?'}
            </h2>
            <p id="status-dialog-message" className="text-ui text-slate-500 mt-1.5">
              {STATUS_CONFIRM[statusTarget.status]?.message || `Are you sure you want to move this job to ${statusTarget.status}?`}
            </p>
            <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5">
              <p className="text-ui font-medium text-slate-900 break-words">{statusTarget.job.title}</p>
              <p className="text-meta text-slate-500 mt-0.5">
                {statusTarget.job.status} <span aria-hidden>→</span> <span className="font-semibold text-slate-700">{statusTarget.status}</span>
              </p>
            </div>
            {statusError && (
              <div role="alert" className="mt-4 text-ui text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2.5">
                {statusError}
              </div>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <Button variant="secondary" onClick={closeStatusDialog} disabled={statusChanging} autoFocus>
                Cancel
              </Button>
              <Button onClick={confirmStatusChange} disabled={statusChanging}>
                {statusChanging ? 'Updating...' : 'Confirm'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={closeDeleteDialog}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-job-title"
            className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-slate-200 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="delete-job-title" className="dialog-title">
              Are you sure you want to delete this job?
            </h2>
            <p className="text-ui text-slate-500 mt-1.5 break-words">{deleteTarget.title}</p>
            {deleteError && (
              <div className="mt-4 text-ui text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2.5">
                {deleteError}
              </div>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <Button variant="secondary" onClick={closeDeleteDialog} disabled={deleting}>
                Cancel
              </Button>
              <Button variant="danger" onClick={confirmDelete} disabled={deleting}>
                {deleting ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg shadow-lg text-ui font-medium ${
            notice.type === 'error' ? 'bg-red-600 text-white' : 'bg-slate-900 text-white'
          }`}
        >
          {notice.text}
        </div>
      )}
      <UploadLimitModal
        open={limitModal}
        count={jobs.length}
        limit={jobCap}
        planName={planLabel(plan)}
        title="Job Limit Reached"
        message={`You've reached your ${planLabel(plan)} Plan limit of ${jobCap} ${jobCap === 1 ? 'job' : 'jobs'}.`}
        detail="Upgrade your plan to create more jobs."
        upgrade={planLabel(plan) !== 'Enterprise'}
        onClose={() => setLimitModal(false)}
      />
    </div>
  );
}
