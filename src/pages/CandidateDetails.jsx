import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { ChevronLeft, ChevronDown, Download, CheckCircle2, Diamond, FileText, GraduationCap, Target, BarChart3, ThumbsUp, AlertTriangle, StickyNote, MessageSquareText, Crown, X, TrendingUp } from 'lucide-react';
import Card from '../components/ui/Card';
import MatchScoreRing from '../components/candidates/MatchScoreRing';
import MatchBreakdown from '../components/candidates/MatchBreakdown';
import { DetailSkeleton } from '../components/ui/Skeleton';
import HumanReviewLabel from '../components/candidates/HumanReviewLabel';
import { getInitials, formatDate, parseServerDate, decisionNote, isScreeningFailed, SCREENING_FAILED } from '../utils/helpers';
import PremiumBadge from '../components/ui/PremiumBadge';
import AdvancedIntelligenceDialog from '../components/billing/AdvancedIntelligenceDialog';
import useAdvancedIntelligenceGate from '../hooks/useAdvancedIntelligenceGate';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchCandidateById, patchCandidateWorkflow } from '../store/slices/candidatesSlice';
import { downloadCandidateReportPdf } from '../utils/candidateReport';
import { invalidateDashboard } from '../store/slices/dashboardSlice';
import { invalidateActivity } from '../store/slices/activitySlice';

const tabs = [
  { id: 'overview', label: 'Overview' },
  { id: 'resume', label: 'Resume' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'skills', label: 'Skills' },
];

const REASON_REQUIRED = 'Rejection reason is required.';

// Order and wording for listing each action's note (read-only) in the Edit Note dialog.
const ACTION_NOTE_LABELS = [['Shortlisted', 'Shortlist'], ['Human Review', 'Move to Review'], ['Rejected', 'Reject']];

const ACTION_TITLES = {
  Shortlisted: 'Shortlist candidate',
  'Human Review': 'Move to review',
  Rejected: 'Reject candidate',
};

function formatScreenedTime(dateStr) {
  const d = parseServerDate(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}


/** Blurs a section's body while it is locked; a click anywhere on it calls `onUnlock` (opens the Advanced Intelligence popup). */
function LockedBlur({ locked, onUnlock, label, name, unlockText = 'Unlock with Advanced Intelligence', children }) {
  return (
    // The content always sits in the same light inner panel as the AI Match Breakdown card; locked, it is also blurred.
    <div className={`relative rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 sm:p-5 ${locked ? 'flex-1' : ''}`}>
      <div className={locked ? 'pointer-events-none select-none blur-[6px]' : ''} aria-hidden={locked || undefined}>{children}</div>
      {locked && (
        <button
          type="button"
          data-locked-section={name}
          onClick={onUnlock}
          aria-label={label}
          className="absolute inset-0 flex items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-2xl bg-white px-3 py-1.5 text-center text-meta font-semibold text-indigo-700 shadow-sm ring-1 ring-indigo-200">
            <Crown className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            {unlockText}
          </span>
        </button>
      )}
    </div>
  );
}

export default function CandidateDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { showPremiumBadge, evaluationLocked, weakAreasLocked, strengthsLocked, careerLocked, planId: gatePlanId } = useAdvancedIntelligenceGate(); // Advanced Intelligence prompt on the actions: Free, Starter, Growth or Enterprise without the add-on
  const [activeTab, setActiveTab] = useState('overview');
  const [actionsOpen, setActionsOpen] = useState(false);
  const [premiumOpen, setPremiumOpen] = useState(false); // Advanced Intelligence popup opened from the PREMIUM icon
  // Free has no Advanced Intelligence add-on to buy, so Free never sees its name: its prompts say "upgrade" instead.
  const isFreePlan = gatePlanId === 'free';
  const unlockText = isFreePlan ? 'Upgrade to unlock' : 'Unlock with Advanced Intelligence';
  const openPremium = () => { setActionsOpen(false); setPremiumOpen(true); };
  const [saving, setSaving] = useState(false);
  const [pendingAction, setPendingAction] = useState(null); // { evaluation | null, title }
  const [noteText, setNoteText] = useState('');
  const [noteError, setNoteError] = useState(''); // rejecting needs a reason
  const noteRef = useRef(null);
  const [saveError, setSaveError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const entry = useAppSelector((s) => s.candidates.byId[id]);
  const candidate = entry?.data || null;
  const loading = (!entry || entry.status === 'loading') && !candidate;
  const error = entry?.error || '';

  // The note box grows with what is typed (the CSS max-height then makes it scroll inside the box) and shrinks back when text is removed.
  useEffect(() => {
    const el = noteRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [noteText, pendingAction]);

  useEffect(() => {
    if (id) dispatch(fetchCandidateById({ id, force: true }));
  }, [dispatch, id]);

  // Choosing an action opens the note dialog first, so the recruiter can record why.
  const openNoteDialog = (evaluation) => {
    setActionsOpen(false);
    setSaveError('');
    setNoteError('');
    // Each action shows only its own note; Edit Note (no action) is the general note.
    setNoteText((evaluation ? candidate?.humanNotes?.[evaluation] : candidate?.humanNote) || '');
    setPendingAction({ evaluation, title: evaluation ? ACTION_TITLES[evaluation] : 'Add note' });
  };

  const handleSave = async () => {
    const { evaluation } = pendingAction;
    if (saving) return;
    // A rejection must come with a reason (spaces alone do not count). The dialog stays open until it has one.
    if (evaluation === 'Rejected' && !noteText.trim()) {
      setNoteError(REASON_REQUIRED);
      noteRef.current?.focus();
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      const payload = { humanNote: noteText.trim() };
      if (evaluation) payload.humanEvaluation = evaluation;
      await dispatch(patchCandidateWorkflow({ id, payload })).unwrap();
      dispatch(invalidateDashboard());
      dispatch(invalidateActivity());
      setPendingAction(null);
    } catch (err) {
      setSaveError(err?.message || 'Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // The cross beside the chosen action takes the decision back. Notes already written are kept.
  const clearDecision = async () => {
    if (saving) return;
    setActionsOpen(false);
    setDownloadError('');
    setSaving(true);
    try {
      await dispatch(patchCandidateWorkflow({ id, payload: { humanEvaluation: '' } })).unwrap();
      dispatch(invalidateDashboard());
      dispatch(invalidateActivity());
    } catch (err) {
      setDownloadError(err?.message || 'Could not remove the decision. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // The action that was taken stays highlighted; the cross on it takes the decision back.
  const clearButton = (evaluation, label) => candidate?.humanEvaluation === evaluation && !showPremiumBadge && (
    <button
      type="button"
      data-clear-decision
      aria-label={`Remove ${label}`}
      title={`Remove ${label}`}
      onClick={clearDecision}
      className="absolute right-4 top-1/2 -translate-y-1/2 inline-flex w-7 h-7 items-center justify-center rounded-md text-red-600 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
    >
      <X className="w-4 h-4" strokeWidth={2.4} />
    </button>
  );

  const handleDownloadPdf = async () => {
    setDownloadError('');
    setDownloading(true);
    try {
      await downloadCandidateReportPdf(candidate, {
        evaluationLocked,
        weakAreasLocked,
        strengthsLocked,
        careerLocked,
        unlockLabel: isFreePlan ? 'Upgrade to unlock' : 'Unlock with Advanced Intelligence',
      });
    } catch (err) {
      setDownloadError(err?.message || 'Could not generate the PDF');
    } finally {
      setDownloading(false);
    }
  };

  // Not in this account (another account's link, or a deleted candidate): go to the list instead of an empty page.
  if (entry?.notFound) return <Navigate to="/candidates" replace />;

  if (loading) return <DetailSkeleton label="Loading candidate" />;

  if (!candidate) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-500">{error || 'Candidate not found.'}</p>
        <button onClick={() => navigate('/candidates')} className="mt-4 text-indigo-600 text-ui font-medium">
          Back to Candidates
        </button>
      </div>
    );
  }

  const failed = isScreeningFailed(candidate);
  const strengths = candidate.strengths?.length
    ? candidate.strengths
    : failed
      ? [SCREENING_FAILED]
      : candidate.screeningStatus !== 'completed'
        ? ['Screening in progress...']
        : ['See AI Summary below'];
  const weaknesses = candidate.weaknesses?.length
    ? candidate.weaknesses
    : failed
      ? ['No result: the screening did not complete']
      : candidate.screeningStatus !== 'completed'
        ? ['Waiting for screening result']
        : candidate.risk
          ? [`Risk flag: ${candidate.risk}`]
          : ['No weak areas returned yet'];
  const screenedOn = candidate.screenedOn ? formatDate(candidate.screenedOn) : '—';
  const screenedTime = candidate.screenedOn ? formatScreenedTime(candidate.screenedOn) : '';
  const showAnalysis = activeTab === 'overview';

  return (
    <div className="space-y-5">
      <button
        onClick={() => navigate('/candidates')}
        className="btn-3d btn-secondary-3d inline-flex items-center gap-1.5 pl-3 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-ui font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
      >
        <ChevronLeft className="w-4 h-4" />
        Back to Candidates
      </button>

      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center shrink-0 shadow-sm ring-4 ring-white">
            <span className="text-kpi font-bold text-white">{getInitials(candidate.name)}</span>
          </div>
          <div>
            <h1 className=" font-bold text-slate-900">{candidate.name}</h1>
            <p className="text-read text-slate-500 mt-0.5">{candidate.job || '—'}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-ui text-slate-500">
              <span>
                <span className="font-semibold">Applied for:</span>{' '}
                <span className="text-slate-600 font-medium">{candidate.job || '—'}</span>
              </span>
              <span className="hidden sm:inline text-slate-300">·</span>
              <span>
                <span className="font-semibold">Screened on:</span>{' '}
                <span className="text-slate-600 font-medium">{screenedOn}</span>
                {screenedTime ? (
                  <span className="ml-4">
                    <span className="font-semibold">Time:</span>{' '}
                    <span className="text-slate-600 font-medium">{screenedTime}</span>
                  </span>
                ) : null}
              </span>
              <span className="hidden sm:inline text-slate-300">·</span>
              <span className="text-slate-600">
                <span className="font-semibold">Current Location:</span> {candidate.location || '—'}
              </span>
              <span className="hidden sm:inline text-slate-300">·</span>
              <span className="text-slate-600">
                <span className="font-semibold">Human Review:</span>{' '}
                <HumanReviewLabel
                  evaluation={candidate.humanEvaluation}
                  note={decisionNote(candidate)}
                  className="text-slate-600"
                />
              </span>
              <span className="hidden sm:inline text-slate-300">·</span>
              <span className={failed ? 'text-red-600 font-medium' : 'text-indigo-600 font-medium'}>
                {failed ? SCREENING_FAILED : candidate.status || candidate.screeningStatus}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start">
          <button
            onClick={handleDownloadPdf}
            disabled={downloading}
            className="btn-3d btn-secondary-3d inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-ui font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 text-slate-400" />
            {downloading ? 'Generating...' : 'Download PDF'}
          </button>
        <div className="relative">
          <button
            onClick={() => setActionsOpen(!actionsOpen)}
            disabled={saving}
            className="btn-3d btn-secondary-3d inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-ui font-medium text-slate-800 hover:bg-slate-50"
          >
            Actions
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </button>
          {actionsOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setActionsOpen(false)} />
              <div className={`absolute right-0 top-full mt-1.5 ${showPremiumBadge ? 'w-56' : 'w-48'} bg-white rounded-lg border border-slate-200 shadow-lg py-1.5 z-50`}>
                {showPremiumBadge && (
                  <>
                    <button type="button" data-premium-header onClick={openPremium} className="flex w-[calc(100%-1rem)] mx-2 items-center gap-2 rounded-lg px-3 py-1.5 text-left whitespace-nowrap text-meta font-semibold text-indigo-800 bg-indigo-100 transition-colors hover:bg-indigo-200">
                      <PremiumBadge />
                      <span>{isFreePlan ? 'Upgrade Plan' : 'Advanced Intelligence'}</span>
                    </button>
                    <div className="my-1 mx-3 border-t border-slate-200" />
                  </>
                )}
                <div className="relative">
                  <button onClick={() => (showPremiumBadge ? openPremium() : openNoteDialog('Shortlisted'))} data-selected={candidate.humanEvaluation === 'Shortlisted'} aria-current={candidate.humanEvaluation === 'Shortlisted' || undefined} className="data-[selected=true]:border-indigo-300 data-[selected=true]:bg-indigo-50 data-[selected=true]:font-semibold flex items-center justify-between gap-3 w-[calc(100%-1rem)] mx-2 text-left px-3 py-2 rounded-lg border border-transparent text-ui font-medium transition-all duration-150 hover:-translate-y-px hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 hover:shadow-[0_3px_8px_-2px_rgba(90,56,204,0.25)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 text-slate-700"><span>Shortlist</span></button>
                  {clearButton('Shortlisted', 'Shortlist')}
                </div>
                <div className="my-1 mx-3 border-t border-slate-200" />
                <div className="relative">
                  <button onClick={() => (showPremiumBadge ? openPremium() : openNoteDialog('Human Review'))} data-selected={candidate.humanEvaluation === 'Human Review'} aria-current={candidate.humanEvaluation === 'Human Review' || undefined} className="data-[selected=true]:border-indigo-300 data-[selected=true]:bg-indigo-50 data-[selected=true]:font-semibold flex items-center justify-between gap-3 w-[calc(100%-1rem)] mx-2 text-left px-3 py-2 rounded-lg border border-transparent text-ui font-medium transition-all duration-150 hover:-translate-y-px hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 hover:shadow-[0_3px_8px_-2px_rgba(90,56,204,0.25)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 text-slate-700"><span>Move to Review</span></button>
                  {clearButton('Human Review', 'Move to Review')}
                </div>
                <div className="my-1 mx-3 border-t border-slate-200" />
                <div className="relative">
                  <button onClick={() => (showPremiumBadge ? openPremium() : openNoteDialog('Rejected'))} data-selected={candidate.humanEvaluation === 'Rejected'} aria-current={candidate.humanEvaluation === 'Rejected' || undefined} className="data-[selected=true]:border-red-300 data-[selected=true]:bg-red-50 data-[selected=true]:font-semibold block w-[calc(100%-1rem)] mx-2 text-left px-3 py-2 rounded-lg border border-transparent text-ui font-medium transition-all duration-150 hover:-translate-y-px hover:border-red-200 hover:bg-red-50 hover:text-red-700 hover:shadow-[0_3px_8px_-2px_rgba(220,38,38,0.25)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 text-red-600">Reject</button>
                  {clearButton('Rejected', 'Reject')}
                </div>
                <div className="my-1 mx-3 border-t border-slate-200" />
                <button onClick={() => (showPremiumBadge ? openPremium() : openNoteDialog(null))} className="flex items-center justify-between gap-3 w-[calc(100%-1rem)] mx-2 text-left px-3 py-2 rounded-lg border border-transparent text-ui font-medium transition-all duration-150 hover:-translate-y-px hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 hover:shadow-[0_3px_8px_-2px_rgba(90,56,204,0.25)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 text-slate-700">
                  <span>{candidate.humanNote ? 'Edit Note' : 'Add Note'}</span>
                </button>
                
              </div>
            </>
          )}
        </div>
        </div>
      </div>

      {premiumOpen && <AdvancedIntelligenceDialog planId={gatePlanId} onClose={() => setPremiumOpen(false)} />}

      {pendingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl bg-white p-6 shadow-xl" role="dialog" aria-modal="true">
            <h2 className="dialog-title">{pendingAction.title}</h2>
            <p className="text-ui text-slate-500 mt-1">
              {pendingAction.evaluation === 'Rejected'
                ? 'Add a note explaining the reason for rejecting this candidate (required).'
                : pendingAction.evaluation
                  ? 'Add a note explaining the reason for this action (optional).'
                  : 'Add remarks or feedback about this candidate.'}
            </p>
            <textarea
              ref={noteRef}
              autoFocus
              rows={5}
              value={noteText}
              onChange={(e) => {
                setNoteText(e.target.value);
                if (noteError && e.target.value.trim()) setNoteError('');
              }}
              maxLength={2000}
              placeholder="Write your note here…"
              aria-invalid={!!noteError}
              aria-describedby={noteError ? 'note-error' : undefined}
              className={`mt-4 block w-full min-h-[7.5rem] max-h-64 resize-y overflow-y-auto whitespace-pre-wrap [overflow-wrap:anywhere] rounded-lg border px-3 py-2 text-ui text-slate-800 focus:outline-none focus:ring-2 ${
                noteError
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                  : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-100'
              }`}
            />
            {noteError && <p id="note-error" role="alert" className="mt-2 text-ui text-red-600">{noteError}</p>}
            {saveError && <p className="mt-2 text-ui text-red-600">{saveError}</p>}
            {!pendingAction.evaluation && ACTION_NOTE_LABELS.some(([key]) => candidate.humanNotes?.[key]) && (
              <div data-action-notes className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-label font-semibold uppercase tracking-wide text-slate-500">Notes from other actions</p>
                <dl className="mt-2 space-y-2.5">
                  {ACTION_NOTE_LABELS.filter(([key]) => candidate.humanNotes?.[key]).map(([key, label]) => (
                    <div key={key}>
                      <dt className="text-meta font-semibold text-slate-700">{label}</dt>
                      <dd className="mt-0.5 text-read text-slate-600 whitespace-pre-wrap [overflow-wrap:anywhere]">{candidate.humanNotes[key]}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setPendingAction(null)}
                disabled={saving}
                className="btn-3d btn-secondary-3d px-4 py-2 rounded-lg border border-slate-200 bg-white text-ui font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className={`btn-3d px-4 py-2 rounded-lg text-ui font-semibold text-white disabled:opacity-50 ${
                  pendingAction.evaluation === 'Rejected' ? 'btn-danger-3d bg-red-600 hover:bg-red-700' : 'btn-primary-3d bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {saving ? 'Saving…' : pendingAction.evaluation ? 'Confirm' : 'Save note'}
              </button>
            </div>
          </div>
        </div>
      )}

      {error && <div className="text-ui text-red-600 bg-red-50 border border-red-100 rounded-lg px-4 py-3">{error}</div>}
      {downloadError && <div className="text-ui text-red-600 bg-red-50 border border-red-100 rounded-lg px-4 py-3">{downloadError}</div>}

      <div className="border-b border-slate-200 overflow-x-auto">
        <div className="flex min-w-max">
          {tabs.map(({ id: tabId, label }) => (
            <button
              key={tabId}
              onClick={() => setActiveTab(tabId)}
              className={`px-4 py-3 text-ui border-b-2 -mb-px transition-colors ${
                activeTab === tabId
                  ? 'font-bold border-indigo-600 text-indigo-600'
                  : 'font-medium border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {/* The hidden bold copy (::before) reserves the bold width, so switching tabs never shifts the row. */}
              <span
                data-label={label}
                className="inline-flex flex-col items-center before:content-[attr(data-label)] before:font-bold before:h-0 before:overflow-hidden before:invisible before:pointer-events-none"
              >
                {label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {showAnalysis && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card className="!p-6">
            <h3 className="flex items-center gap-2 card-title mb-6"><Target className="w-[18px] h-[18px] shrink-0 text-indigo-600" strokeWidth={2} />AI Match Score</h3>
            <div className="flex flex-col items-center pb-2">
              <MatchScoreRing score={candidate.score || 0} size={176} showLabel={false} />
              <p className="text-ui text-slate-500 mt-3 text-center max-w-xs">
                {failed ? SCREENING_FAILED : candidate.status || candidate.humanEvaluation || 'Screened profile'}
              </p>
            </div>
          </Card>

          <Card className="!p-6">
            <h3 className="flex items-center gap-2 card-title mb-4"><BarChart3 className="w-[18px] h-[18px] shrink-0 text-indigo-600" strokeWidth={2} />AI Match Breakdown</h3>
            {/* Outer card = this Card; the scores sit in an inner panel. Starter and Free have no 100-Point Evaluation: the bars
                and scores stay blurred (category names readable) and the unlock button sits on top of them, until the Advanced Intelligence add-on is bought. */}
            <div className="relative rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 sm:p-5">
              <MatchBreakdown breakdown={candidate.breakdown} blurScores={evaluationLocked} onUnlock={evaluationLocked ? openPremium : undefined} unlockText={unlockText} />
            </div>
          </Card>

          {/* Locked: the panel fills the card, so the unlock label is centred in the whole box even beside a taller one. */}
          <Card className="!p-6 flex flex-col">
            <h3 className="flex items-center gap-2 card-title mb-4"><ThumbsUp className="w-[18px] h-[18px] shrink-0 text-indigo-600" strokeWidth={2} />Strengths</h3>
            <LockedBlur locked={strengthsLocked} onUnlock={openPremium} name="Strengths" unlockText={unlockText} label={isFreePlan ? 'Upgrade your plan to unlock the Candidate Strengths' : 'Unlock the Candidate Strengths with Advanced Intelligence'}>
              <ul className="space-y-3.5">
                {strengths.map((s, i) => (
                  <li key={`${i}-${s}`} className="flex items-start gap-3">
                    <CheckCircle2 className="w-[18px] h-[18px] text-emerald-500 mt-0.5 shrink-0" />
                    <span className="text-read text-slate-600">{s}</span>
                  </li>
                ))}
              </ul>
            </LockedBlur>
          </Card>

          <Card className="!p-6 flex flex-col">
            <h3 className="flex items-center gap-2 card-title mb-4"><AlertTriangle className="w-[18px] h-[18px] shrink-0 text-indigo-600" strokeWidth={2} />Missing / Weak Areas</h3>
            {/* Free: the findings stay blurred until the Advanced Intelligence add-on is bought. */}
            <LockedBlur locked={weakAreasLocked} onUnlock={openPremium} name="Missing / Weak Areas" unlockText={unlockText} label={isFreePlan ? 'Upgrade your plan to unlock the Missing / Weak Areas findings' : 'Unlock the Missing / Weak Areas findings with Advanced Intelligence'}>
              <ul className="space-y-3.5">
                {weaknesses.map((w) => (
                  <li key={w} className="flex items-start gap-3">
                    <Diamond className="w-3.5 h-3.5 text-red-500 fill-red-500 mt-1 shrink-0" />
                    <span className="text-read text-slate-600">{w}</span>
                  </li>
                ))}
              </ul>
            </LockedBlur>
          </Card>

          <Card className="!p-6 lg:col-span-2">
            <div className="flex items-center justify-between mb-3">
              <h3 className="flex items-center gap-2 card-title"><StickyNote className="w-[18px] h-[18px] shrink-0 text-indigo-600" strokeWidth={2} />Recruiter Note</h3>
              <button
                onClick={() => (showPremiumBadge ? openPremium() : openNoteDialog(null))}
                className="tap-target text-ui font-medium text-indigo-600 hover:text-indigo-700"
              >
                {candidate.humanNote ? 'Edit' : 'Add note'}
              </button>
            </div>
            {candidate.humanNote ? (
              <p className="text-read text-slate-600 whitespace-pre-wrap [overflow-wrap:anywhere]">{candidate.humanNote}</p>
            ) : (
              <p className="text-ui text-slate-500">No note yet. Add remarks or the reason for your decision.</p>
            )}
          </Card>

          {(candidate.summary || (candidate.growthPattern && !careerLocked)) && (
            <Card className="!p-6 lg:col-span-2">
              <h3 className="flex items-center gap-2 card-title mb-3"><FileText className="w-[18px] h-[18px] shrink-0 text-indigo-600" strokeWidth={2} />Executive Summary</h3>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 sm:p-5">
                {candidate.growthPattern && !careerLocked && (
                  <p className="text-ui text-indigo-700 bg-indigo-50 rounded-lg px-3 py-2 mb-3">
                    Growth Pattern: {candidate.growthPattern}
                  </p>
                )}
                <p className="text-read text-slate-600 whitespace-pre-wrap">
                  {candidate.summary || candidate.remarks}
                </p>
              </div>
            </Card>
          )}

          {/* Without the add-on (Free, Starter, Growth): Career Progression is locked in its own card, so the Executive Summary reads as fully open. */}
          {careerLocked && candidate.growthPattern && (
            <Card className="!p-6 lg:col-span-2">
              <h3 className="flex items-center gap-2 card-title mb-3"><TrendingUp className="w-[18px] h-[18px] shrink-0 text-indigo-600" strokeWidth={2} />Career Progression</h3>
              <LockedBlur locked onUnlock={openPremium} name="Career Progression" unlockText={unlockText} label={isFreePlan ? 'Upgrade your plan to unlock the Career Progression' : 'Unlock the Career Progression with Advanced Intelligence'}>
                <p className="text-read text-slate-600">{candidate.growthPattern}</p>
              </LockedBlur>
            </Card>
          )}

          {(candidate.interviewQuestions || []).length > 0 && (
            <Card className="!p-6 lg:col-span-2">
              <h3 className="flex items-center gap-2 card-title mb-4"><MessageSquareText className="w-[18px] h-[18px] shrink-0 text-indigo-600" strokeWidth={2} />Interview Questions</h3>
              <LockedBlur locked={weakAreasLocked} onUnlock={openPremium} name="Interview Questions" unlockText={unlockText} label={isFreePlan ? 'Upgrade your plan to unlock the Interview Questions' : 'Unlock the Interview Questions with Advanced Intelligence'}>
                <ol className="space-y-3 list-decimal list-inside">
                  {candidate.interviewQuestions.map((q) => (
                    <li key={q} className="text-read text-slate-600">{q}</li>
                  ))}
                </ol>
              </LockedBlur>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'resume' && (
        <Card className="!p-6">
          <h3 className="card-title mb-1">Resume</h3>
          <p className="text-ui text-slate-500 mb-6">{candidate.resumeFilename || 'No file name'}</p>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-8 text-center sm:p-10">
            <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            {candidate.resumeUrl ? (
              <a
                href={candidate.resumeUrl}
                target="_blank"
                rel="noreferrer"
                className="tap-target text-ui font-medium text-indigo-600 hover:text-indigo-700"
              >
                Open Resume URL
              </a>
            ) : (
              <p className="text-ui text-slate-500">Resume URL not available yet.</p>
            )}
          </div>
        </Card>
      )}

      {activeTab === 'experience' && (
        <Card className="!p-6">
          <h3 className="card-title mb-4">Work Experience</h3>
          {(candidate.experienceHistory || []).length === 0 ? (
            <p className="text-ui text-slate-500">No experience details returned from screening yet.</p>
          ) : (
            // Same light inner panel as the AI Match Breakdown card.
            <div className="space-y-6 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 sm:p-5">
              {candidate.experienceHistory.map((exp, i) => (
                <div key={i} className="relative pl-6 pb-6 border-l-2 border-indigo-100 last:pb-0">
                  <div className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 bg-indigo-500 rounded-full" />
                  <h4 className="text-ui font-semibold text-slate-900">{exp.title}</h4>
                  <p className="text-ui text-indigo-600 mt-0.5">{exp.company}</p>
                  <p className="text-meta text-slate-500 mt-0.5">{exp.duration}</p>
                  <p className="text-read text-slate-600 mt-2">{exp.description}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'education' && (
        <Card className="!p-6">
          <h3 className="card-title mb-4">Education</h3>
          {(candidate.education || []).length === 0 ? (
            <p className="text-ui text-slate-500">No education details returned yet.</p>
          ) : (
            // Same light inner panel as the AI Match Breakdown card.
            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 sm:p-5">
              {candidate.education.map((edu, i) => (
                <div key={i} className="flex items-start gap-4 p-1">
                  <GraduationCap className="w-5 h-5 text-indigo-500 mt-0.5" />
                  <div>
                    <h4 className="text-ui font-semibold text-slate-900">{edu.degree}</h4>
                    <p className="text-ui text-slate-500">{edu.school}</p>
                    <p className="text-meta text-slate-500">{edu.year}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'skills' && (
        <Card className="!p-6">
          <h3 className="card-title mb-4">Skills</h3>
          {/* Same light inner panel as the AI Match Breakdown card. */}
          <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 sm:p-5">
            {(candidate.skills || []).length === 0 ? (
              <p className="text-ui text-slate-500">No skills list returned yet.</p>
            ) : (
              candidate.skills.map((skill) => (
                <span key={skill} className="px-3 py-1.5 bg-indigo-50 text-indigo-700 text-ui font-medium rounded-lg border border-indigo-100">
                  {skill}
                </span>
              ))
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
