import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getStoredUser } from '../api/config';
import { ArrowUpDown, Briefcase, CalendarDays, ChevronLeft, ChevronRight, Download, FileSearch, ListFilter, Users, X } from 'lucide-react';
import Card from '../components/ui/Card';
import SearchInput from '../components/ui/SearchInput';
import FilterDropdown from '../components/ui/FilterDropdown';
import CandidateTable, { CANDIDATE_CSV_HEADERS, candidateCsvRow } from '../components/candidates/CandidateTable';
import { downloadCsv } from '../utils/csv';
import { TableSkeleton } from '../components/ui/Skeleton';
import useCandidates from '../hooks/useCandidates';
import { recommendationBucket } from '../utils/recommendation';
import { decisionNote, humanReviewLabel, reviewLabel, isScreeningFailed, parseServerDate } from '../utils/helpers';
import { getExperienceYears, matchesExperience, parseExperienceQuery } from '../utils/experience';


// The first two and last two pages always stay (1 2 … 9 10). With them, only the current page and the page on each side show
// (on page 4: 1 2 3 4 5 … 9 10; on page 5: 1 2 … 4 5 6 … 9 10); every other page is "…".
function pageItemsFor(currentPage, totalPages) {
  const keep = new Set();
  for (let n = 1; n <= totalPages; n += 1) {
    if (n <= 2 || n > totalPages - 2) keep.add(n);
  }
  [currentPage - 1, currentPage, currentPage + 1].forEach((n) => keep.add(n));
  const sorted = [...keep].filter((n) => n >= 1 && n <= totalPages).sort((x, y) => x - y);
  const items = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) items.push(`gap-${n}`);
    items.push(n);
  });
  return items;
}

// Same values the table shows: the calendar date and the time of day of `screenedOn`. Missing/invalid sorts last.
function screenedParts(value) {
  const d = parseServerDate(value);
  if (!value || Number.isNaN(d.getTime())) return null;
  return {
    day: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
    time: d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(),
  };
}

// "yyyy-mm-dd" from a date input -> local start (or end) of that day in ms; null when empty/invalid.
function dayBound(value, end) {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return null;
  return end ? new Date(y, m - 1, d, 23, 59, 59, 999).getTime() : new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
}

function compareScreened(a, b, primary, secondary) {
  const pa = screenedParts(a.screenedOn);
  const pb = screenedParts(b.screenedOn);
  if (!pa && !pb) return 0;
  if (!pa) return 1;
  if (!pb) return -1;
  return pb[primary] - pa[primary] || pb[secondary] - pa[secondary];
}

// No content hash is stored, and every screening gets a new id and a new resume path/file name,
// so the same candidate is recognised by email, then phone, then the original resume file name
// (without the `<candidateId>_` upload prefix) — always within the same job.
const UPLOAD_PREFIX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}_/i;

function resumeKey(c) {
  const email = String(c.email || '').trim().toLowerCase();
  const phone = String(c.phone || '').replace(/\D/g, '');
  const file = String(c.resumeFilename || '').split('/').pop().replace(UPLOAD_PREFIX, '').trim().toLowerCase();
  const identity = email ? `email:${email}` : phone.length >= 7 ? `phone:${phone}` : file ? `file:${file}` : null;
  if (!identity) return null;
  return `${c.jobCode || c.jobId || c.job || ''}|${identity}`;
}

// The earliest completed screening of a resume stays "Completed"; later completed ones are duplicates.
function markDuplicates(candidates) {
  const completed = candidates
    .filter((c) => String(c.screeningStatus).toLowerCase() === 'completed' && resumeKey(c))
    .sort((a, b) => {
      const ta = parseServerDate(a.screenedOn).getTime() || 0;
      const tb = parseServerDate(b.screenedOn).getTime() || 0;
      return ta - tb || String(a.id).localeCompare(String(b.id));
    });
  const seen = new Set();
  const duplicates = new Set();
  completed.forEach((c) => {
    const key = resumeKey(c);
    if (seen.has(key)) duplicates.add(c.id);
    else seen.add(key);
  });
  return candidates.map((c) => (duplicates.has(c.id) ? { ...c, isDuplicate: true } : c));
}

// Flatten any value (string, number, array, nested object) into lowercase searchable text.
function toText(value) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(toText).join(' ');
  if (typeof value === 'object') return Object.values(value).map(toText).join(' ');
  return '';
}

function searchText(c) {
  return [
    c.name, c.email, c.phone, c.job, c.jobCode, c.location, c.status, c.humanEvaluation,
    c.skills, c.education, c.experienceHistory, c.strengths, c.weaknesses,
    c.summary, c.remarks, c.risk, c.resumeFilename,
  ].map(toText).join(' ').toLowerCase();
}

// The search box and filters are remembered for this browser tab (per signed-in user), so opening a candidate and coming
// back leaves the list exactly as it was. Cleared on logout and when the tab is closed.
const FILTERS_KEY = 'hireai_candidate_filters';
const DEFAULT_FILTERS = { search: '', jobFilter: 'All', statusFilter: 'All', sortBy: 'screened-on', bucket: 'all', dateFilter: 'All', fromDate: '', toDate: '', page: 1 };
// Views a link can open with ?view=... (the Dashboard's "Needs Your Attention"). Awaiting review mirrors the Dashboard's
// "Awaiting Review" count: no final human decision yet (undecided or moved to Human Review). A failed screening has no result to review.
const VIEWS = {
  'awaiting-review': {
    label: 'Awaiting review',
    test: (c) => !isScreeningFailed(c) && ['N/A', 'Human Review'].includes(humanReviewLabel(c.humanEvaluation)),
  },
  'failed-screening': { label: 'Failed screenings', test: (c) => isScreeningFailed(c) },
};
// The filter's first choices are the same groups as the cards above the list; picking either one selects the other.
const CARD_FILTERS = { Recommended: 'recommended', 'Consider after Interview': 'consider', 'Not Recommended': 'not' };
const filtersKey = () => `${FILTERS_KEY}:${getStoredUser()?.id || ''}`;

function loadFilters() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(filtersKey()) || 'null');
    if (!saved || typeof saved !== 'object') return DEFAULT_FILTERS;
    const out = { ...DEFAULT_FILTERS };
    Object.keys(DEFAULT_FILTERS).forEach((k) => {
      if (typeof saved[k] === typeof DEFAULT_FILTERS[k]) out[k] = saved[k]; // ignore anything of the wrong type
    });
    out.page = Number.isInteger(out.page) && out.page >= 1 ? out.page : 1;
    // A filter remembered from before the cards and the filter were linked moves onto its card.
    const card = CARD_FILTERS[out.statusFilter === 'Highly Recommended' ? 'Recommended' : out.statusFilter];
    if (card) out.bucket = card;
    if (out.bucket !== 'all') out.statusFilter = 'All';
    return out;
  } catch {
    return DEFAULT_FILTERS;
  }
}

export default function Candidates() {
  const { candidates: rawCandidates, jobOptions, statusOptions, loading, error, reload } = useCandidates();

  // Resumes are screened in the background after upload. Rows appear only once screening has finished
  // (Completed or Failed); while it runs we just show a count above the table and keep refreshing.
  const isInProgress = (c) => ['processing', 'queued'].includes(String(c.screeningStatus || '').toLowerCase());
  const processingCount = useMemo(() => rawCandidates.filter(isInProgress).length, [rawCandidates]);
  useEffect(() => {
    if (processingCount === 0) return undefined;
    const timer = setInterval(() => { reload().catch(() => {}); }, 2500);
    return () => clearInterval(timer);
  }, [processingCount, reload]);
  const candidates = useMemo(() => markDuplicates(rawCandidates.filter((c) => !isInProgress(c))), [rawCandidates]);
  const [searchParams, setSearchParams] = useSearchParams();
  // The view lives in the address (?view=...), so links, Back/Forward and "Show all candidates" all stay in step with it.
  const view = VIEWS[searchParams.get('view')] ? searchParams.get('view') : null;
  // A link with ?view= starts from a clean list, so a remembered search or filter cannot hide the people the link promised.
  const [saved] = useState(() => (view ? DEFAULT_FILTERS : loadFilters()));
  const clearView = () => {
    setPage(1);
    setSearchParams((prev) => { const next = new URLSearchParams(prev); next.delete('view'); return next; }, { replace: true });
  };
  const jobFromLink = searchParams.get('job'); // a link from the Jobs page wins over what was saved
  const [search, setSearch] = useState(saved.search);
  const [chosenJob, setJobFilter] = useState(jobFromLink || saved.jobFilter);
  // A remembered job that has since been deleted would show an empty list, so it counts as "All Jobs".
  const jobFilter = loading || jobFromLink || chosenJob === 'All' || jobOptions.some((o) => o.value === chosenJob) ? chosenJob : 'All';
  const [statusFilter, setStatusFilter] = useState(saved.statusFilter);
  const [sortBy, setSortBy] = useState(saved.sortBy);
  const [bucket, setBucket] = useState(saved.bucket);
  const [dateFilter, setDateFilter] = useState(saved.dateFilter);
  const [fromDate, setFromDate] = useState(saved.fromDate);
  const [toDate, setToDate] = useState(saved.toDate);
  const [page, setPage] = useState(jobFromLink ? 1 : saved.page);
  const perPage = 10;

  // Remember the current search, filters and page for when the person comes back from a candidate.
  useEffect(() => {
    try {
      sessionStorage.setItem(filtersKey(), JSON.stringify({ search, jobFilter, statusFilter, sortBy, bucket, dateFilter, fromDate, toDate, page }));
    } catch { /* storage unavailable: the list just won't be remembered */ }
  }, [search, jobFilter, statusFilter, sortBy, bucket, dateFilter, fromDate, toDate, page]);

  const searchIndex = useMemo(() => new Map(candidates.map((c) => [c.id, searchText(c)])), [candidates]);

  const experienceYears = useMemo(() => new Map(candidates.map((c) => [c.id, getExperienceYears(c)])), [candidates]);

  const filtered = useMemo(() => {
    // Every space-separated keyword must appear somewhere in the candidate's data (case-insensitive, partial).
    // "2 years" / "5+ years" / "2.5 years" filter on the candidate's actual experience; the rest are keywords.
    const { constraints, rest } = parseExperienceQuery(search);
    const terms = rest.toLowerCase().split(/\s+/).filter(Boolean);
    // Custom Date: inclusive of the whole From day and the whole To day, on the "Screened On" value.
    const from = dateFilter === 'custom' ? dayBound(fromDate, false) : null;
    const to = dateFilter === 'custom' ? dayBound(toDate, true) : null;
    return candidates
      .filter((c) => {
        const haystack = searchIndex.get(c.id) || '';
        const years = experienceYears.get(c.id) ?? null;
        const matchesSearch =
          terms.every((term) => haystack.includes(term)) &&
          constraints.every((constraint) => matchesExperience(years, constraint));
        const matchesJob = jobFilter === 'All' || c.jobId === jobFilter || c.job === jobFilter;
        const matchesBucket = bucket === 'all' || recommendationBucket(c.status) === bucket;
        const matchesView = !view || VIEWS[view].test(c);
        const matchesStatus = statusFilter === 'All' || c.status === statusFilter || c.humanEvaluation === statusFilter
          || (statusFilter === 'Note Added' && reviewLabel(c.humanEvaluation, decisionNote(c)) === 'Note Added');
        let matchesDate = true;
        if (from != null || to != null) {
          const screened = parseServerDate(c.screenedOn).getTime();
          matchesDate = Number.isFinite(screened) && (from == null || screened >= from) && (to == null || screened <= to);
        }
        // "Duplicates only" in the Sort by menu also narrows the list; combine it with a job to see that job's duplicates.
        const matchesDuplicate = sortBy !== 'duplicate' || c.isDuplicate;
        return matchesSearch && matchesJob && matchesStatus && matchesDate && matchesBucket && matchesView && matchesDuplicate;
      })
      .sort((a, b) => {
        if (sortBy === 'score-desc') return b.score - a.score;
        if (sortBy === 'score-asc') return a.score - b.score;
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'screened-on' || sortBy === 'duplicate') return compareScreened(a, b, 'day', 'time');
        if (sortBy === 'time') return compareScreened(a, b, 'time', 'day');
        return 0;
      });
  }, [candidates, searchIndex, experienceYears, search, jobFilter, statusFilter, sortBy, dateFilter, fromDate, toDate, bucket, view]);

  const filterValue = bucket === 'all' ? statusFilter : Object.keys(CARD_FILTERS).find((name) => CARD_FILTERS[name] === bucket);
  const filterOptions = ['All', ...Object.keys(CARD_FILTERS), ...statusOptions.filter((o) => o !== 'All' && !CARD_FILTERS[o])];
  const chooseFilter = (value) => {
    setBucket(CARD_FILTERS[value] || 'all');
    setStatusFilter(CARD_FILTERS[value] ? 'All' : value);
    setPage(1);
  };

  const bucketCounts = useMemo(() => {
    const counts = { all: candidates.length, recommended: 0, consider: 0, not: 0 };
    candidates.forEach((c) => {
      const b = recommendationBucket(c.status);
      if (counts[b] !== undefined) counts[b] += 1;
    });
    return counts;
  }, [candidates]);
  const summary = [
    { id: 'all', label: 'All Candidates', dot: 'bg-indigo-500' },
    { id: 'recommended', label: 'Recommended', dot: 'bg-emerald-500' },
    { id: 'consider', label: 'Consider after Interview', dot: 'bg-blue-500' },
    { id: 'not', label: 'Not Recommended', dot: 'bg-red-500' },
  ];

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  // The list can shrink while the page is open (it refreshes while resumes are still being screened), so never stay past the last page.
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);
  const pageItems = pageItemsFor(currentPage, totalPages);
  // Every slot (page number or "…") is the same width, and the strip reserves room for the longest layout, so the arrows
  // and the pagination box keep one size and position while you move between pages.
  const maxSlots = Math.max(...Array.from({ length: totalPages }, (_, i) => pageItemsFor(i + 1, totalPages).length));
  const jobFilterOptions = [{ value: 'All', label: 'All Jobs' }, ...jobOptions];

  const from = filtered.length === 0 ? 0 : (currentPage - 1) * perPage + 1;
  const to = Math.min(currentPage * perPage, filtered.length);
  const pageButton = (active) =>
    `w-9 h-9 shrink-0 rounded-lg text-ui tabular-nums ${active ? 'bg-slate-100 font-semibold text-slate-900' : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-lg bg-indigo-50 text-meta font-medium text-indigo-700">
            <Users className="w-3 h-3" /> Candidates
          </span>
          <h1 className="mt-3 font-bold text-slate-900 tracking-tight">Candidates</h1>
          <p className="page-subtitle">View and manage all screened candidates.</p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            data-tour="candidates-csv"
            onClick={() => downloadCsv([CANDIDATE_CSV_HEADERS, ...filtered.map(candidateCsvRow)], 'candidates.csv')}
            disabled={filtered.length === 0}
            className="btn-3d btn-secondary-3d inline-flex items-center gap-2 px-3.5 h-9 bg-white border border-slate-200 rounded-xl text-ui font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.8} />
            Download CSV
          </button>
          <Link
            to="/resume-screening"
            className="btn-3d btn-primary-3d inline-flex items-center gap-2 px-4 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-ui font-semibold"
          >
            <FileSearch className="w-3.5 h-3.5" strokeWidth={2} />
            Screen Resumes
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {summary.map((card) => {
          const count = bucketCounts[card.id] ?? 0;
          const pct = bucketCounts.all ? Math.round((count / bucketCounts.all) * 100) : 0;
          const active = bucket === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => { setBucket(card.id); setStatusFilter('All'); setPage(1); }}
              aria-pressed={active}
              className={`text-left rounded-2xl px-4 py-3.5 transition-colors border ${
                active
                  ? 'border-indigo-400 bg-white shadow-[0_0_0_3px_rgba(129,104,238,0.16),0_8px_18px_-12px_rgba(107,71,230,0.45)]'
                  : 'border-slate-200/80 bg-white hover:border-slate-300 shadow-[0_1px_2px_rgba(18,18,28,0.04)]'
              }`}
            >
              <span className={`flex items-center gap-2 text-[15px] leading-5 ${active ? 'font-semibold text-slate-800' : 'font-normal text-slate-600'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${card.dot}`} />
                {card.label}
              </span>
              <span className="mt-2 flex items-end justify-between">
                <span className={`text-kpi tracking-tight tabular-nums leading-none ${active ? 'font-bold text-slate-800' : 'font-medium text-slate-700'}`}>{count}</span>
                <span className={`font-mono text-meta ${active ? 'font-medium text-slate-700' : 'text-slate-500'}`}>{pct}%</span>
              </span>
            </button>
          );
        })}
      </div>

      {processingCount > 0 && (
        <div data-screening-banner className="screening-pulse flex items-center gap-3 rounded-xl border-2 border-indigo-400 bg-indigo-50 px-4 py-3 text-[15px] leading-6 font-semibold text-indigo-800">
          <span className="h-[18px] w-[18px] shrink-0 animate-spin rounded-full border-[2.5px] border-indigo-300 border-t-indigo-700" />
          {processingCount} {processingCount === 1 ? 'resume is' : 'resumes are'} being screened. {processingCount === 1 ? 'It' : 'They'} will appear here when finished.
        </div>
      )}

      {view && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-2.5 text-ui text-indigo-800">
          <span>
            Showing <strong className="font-semibold">{VIEWS[view].label}</strong>: {filtered.length} {filtered.length === 1 ? 'candidate' : 'candidates'}
          </span>
          <button
            type="button"
            onClick={clearView}
            className="ml-auto inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-meta font-medium text-indigo-700 hover:bg-indigo-100"
          >
            <X className="h-3 w-3" aria-hidden="true" /> Show all candidates
          </button>
        </div>
      )}

      <Card padding={false}>
        <div className="p-4">
          <div className={`flex flex-col gap-3 lg:flex-row lg:items-center ${dateFilter === 'custom' ? 'lg:flex-wrap' : ''}`}>
            <SearchInput
              data-tour="candidates-search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by keywords (skills, experience, name etc)"
              highlighted={search.trim() !== ''}
              className={`w-full lg:flex-1 lg:min-w-[240px] ${dateFilter === 'custom' ? 'lg:basis-full' : ''}`}
            />
            <div className={`grid grid-cols-1 sm:grid-cols-2 lg:flex items-end gap-3 ${dateFilter === 'custom' ? 'lg:flex-wrap xl:flex-nowrap xl:w-full xl:min-w-0' : 'lg:flex-wrap'}`}>
              <FilterDropdown strong icon={Briefcase} highlighted={jobFilter !== 'All'} className="lg:w-[165px]" value={jobFilter} options={jobFilterOptions} onChange={(v) => { setJobFilter(v); setPage(1); }} />
              <FilterDropdown strong data-tour="candidates-recommendation" icon={ListFilter} highlighted={filterValue !== 'All'} className={bucket === 'consider' ? 'lg:w-[235px]' : bucket === 'not' ? 'lg:w-[205px]' : 'lg:w-[170px]'} value={filterValue} options={filterOptions} onChange={chooseFilter} />
              <FilterDropdown strong
                icon={CalendarDays}
                highlighted={dateFilter !== 'All'}
                className="lg:w-[140px]"
                value={dateFilter}
                options={[
                  { value: 'All', label: 'All Dates' },
                  { value: 'custom', label: 'Custom Date' },
                ]}
                onChange={(v) => { setDateFilter(v); setPage(1); }}
              />
              {dateFilter === 'custom' && (
                <>
                  <label className="flex flex-col gap-1 text-meta font-medium text-slate-500">
                    From Date
                    <input
                      type="date"
                      value={fromDate}
                      max={toDate || undefined}
                      onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
                      className={`w-full px-3 py-2 text-ui border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 ${fromDate ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-800'}`}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-meta font-medium text-slate-500">
                    To Date
                    <input
                      type="date"
                      value={toDate}
                      min={fromDate || undefined}
                      onChange={(e) => { setToDate(e.target.value); setPage(1); }}
                      className={`w-full px-3 py-2 text-ui border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 ${toDate ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-800'}`}
                    />
                  </label>
                </>
              )}
              <FilterDropdown strong
                icon={ArrowUpDown}
                highlighted={sortBy !== 'screened-on'}
                className="lg:w-[215px]"
                value={sortBy}
                options={[
                  { value: 'score-desc', label: 'Sort by: Match Score' },
                  { value: 'score-asc', label: 'Sort by: Score Asc' },
                  { value: 'name', label: 'Sort by: Name' },
                  { value: 'screened-on', label: 'Sort by: Screened On' },
                  { value: 'time', label: 'Sort by: Time' },
                  { value: 'duplicate', label: 'Sort by: Duplicate' },
                ]}
                onChange={(v) => { setSortBy(v); setPage(1); }}
              />
            </div>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={perPage} cols={7} label="Loading candidates" />
        ) : error ? (
          <div className="p-8 text-center text-ui text-red-600">{error.message || 'Failed to load candidates'}</div>
        ) : (
          <>
            <CandidateTable candidates={paged} showJob showScreenedOn minRows={perPage} />
          </>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 border-t border-slate-100">
          <p className="text-meta text-slate-500">
            Showing <span className="font-semibold text-slate-900">{from}–{to}</span> of{' '}
            <span className="font-semibold text-slate-900">{filtered.length}</span> candidates
          </p>
          {/* A job is picked and nothing has been screened for it yet (not just "no match for the search"): say what to do next. */}
          {!loading && !error && jobFilter !== 'All' && filtered.length === 0 && !candidates.some((c) => c.jobId === jobFilter || c.job === jobFilter) && (
            <div data-testid="no-resumes-yet" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center">
              <p className="text-ui font-semibold text-slate-800">Upload Resumes to See Candidates Report</p>
              <Link
                to={`/resume-screening?job=${encodeURIComponent(jobFilter)}`}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-ui font-semibold"
              >
                <FileSearch className="w-3.5 h-3.5" strokeWidth={2} />
                Screen Resumes
              </Link>
            </div>
          )}
          <div className="flex max-w-full flex-wrap items-center justify-center gap-1 sm:flex-nowrap">
            <button
              onClick={() => setPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              aria-label="Previous page"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:hover:bg-white mr-1"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex max-w-full flex-wrap items-center justify-center gap-1 sm:flex-nowrap sm:min-w-[var(--pager-w)]" style={{ '--pager-w': `${maxSlots * 36 + (maxSlots - 1) * 4}px` }}>
              {pageItems.map((n) => (
                typeof n === 'number' ? (
                  <button
                    key={n}
                    onClick={() => setPage(n)}
                    aria-label={`Page ${n}`}
                    aria-current={currentPage === n ? 'page' : undefined}
                    className={pageButton(currentPage === n)}
                  >
                    {n}
                  </button>
                ) : (
                  <span key={n} aria-hidden="true" className="w-9 shrink-0 text-center text-ui text-slate-500 select-none">…</span>
                )
              ))}
            </div>
            <button
              onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              aria-label="Next page"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:hover:bg-white ml-1"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
}
