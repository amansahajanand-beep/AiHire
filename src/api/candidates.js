import { apiDownload, apiGet, apiPatchJson } from './client';

export async function listCandidates({ jobId, status } = {}) {
  const params = new URLSearchParams();
  if (jobId) params.set('job_id', jobId);
  if (status) params.set('status_filter', status);
  const qs = params.toString() ? `?${params}` : '';
  const rows = await apiGet(`/api/candidates${qs}`);
  return {
    candidates: (rows || []).map(mapCandidate),
    source: 'live',
  };
}

export async function getCandidate(candidateId) {
  const row = await apiGet(`/api/candidates/${candidateId}`);
  return mapCandidate(row);
}

export async function updateCandidateWorkflow(candidateId, payload) {
  const row = await apiPatchJson(`/api/candidates/${candidateId}/workflow`, {
    humanEvaluation: payload.humanEvaluation,
    humanNote: payload.humanNote,
    availability: payload.availability,
  });
  return mapCandidate(row);
}

export async function downloadCandidateResume(candidateId) {
  return apiDownload(`/api/candidates/${candidateId}/resume`);
}

export async function getDashboardTotals() {
  return apiGet('/api/dashboard/totals');
}

// JS reports UTC minus local time in minutes; the backend uses it to bucket by the viewer's day.
const tzOffset = () => new Date().getTimezoneOffset();

export async function getScreeningOverview({ period = 'all' } = {}) {
  const data = await apiGet(`/api/dashboard/screening-overview?period=${period}&tz_offset=${tzOffset()}`);
  return data?.points || [];
}

export async function getHiringPipeline({ period = 'all' } = {}) {
  const data = await apiGet(`/api/dashboard/pipeline?period=${period}&tz_offset=${tzOffset()}`);
  return data?.stages || [];
}

// Returns the feed plus the real totals (every event, not just the ones in the feed).
export async function getHiringActivityData({ type, limit = 50, from, to } = {}) {
  const params = new URLSearchParams();
  if (type && type !== 'All') params.set('type', type);
  if (limit) params.set('limit', String(limit));
  // Optional period (ISO strings): only events inside it are listed and counted.
  if (from) params.set('date_from', from);
  if (to) params.set('date_to', to);
  const qs = params.toString() ? `?${params}` : '';
  const data = await apiGet(`/api/hiring-activity${qs}`);
  return {
    activities: data?.activities || [],
    total: typeof data?.total === 'number' ? data.total : null,
    counts: data?.counts || null,
    performers: data?.performers || null,
  };
}

export async function getHiringActivity(opts = {}) {
  return (await getHiringActivityData(opts)).activities;
}

// The screening engine grades its top matches "Highly Recommended"; the app shows them as "Recommended".
const shownStatus = (status) => (status === 'Highly Recommended' ? 'Recommended' : status || 'Pending');

function mapCandidate(c) {
  const breakdown = c.breakdown || {};
  return {
    id: c.id,
    name: c.name || c.resume_filename || 'Candidate',
    email: c.email || '',
    phone: c.phone || '',
    job: c.job || c.applied_role || '',
    jobId: c.job_id,
    jobCode: c.job_code,
    location: c.location || '',
    score: c.score ?? 0,
    status: shownStatus(c.status),
    screeningStatus: c.screening_status,
    screenedOn: c.screened_on || c.created_at,
    resumeFilename: c.resume_filename,
    resumeUrl: c.resume_url,
    strengths: c.strengths || [],
    weaknesses: c.weaknesses || [],
    breakdown: {
      skills: breakdown.skills ?? 0,
      experience: breakdown.experience ?? 0,
      education: breakdown.education ?? 0,
      stability: breakdown.stability ?? breakdown.keywords ?? 0,
      overall: breakdown.overall ?? c.score ?? 0,
    },
    scoreDetails: c.score_details || {},
    remarks: c.remarks || c.summary,
    summary: c.summary || c.remarks,
    risk: c.risk,
    growthPattern: c.growth_pattern,
    interviewQuestions: c.interview_questions || [],
    aiConfidence: c.ai_confidence,
    humanEvaluation: c.human_evaluation,
    humanNote: c.human_note, // the general note (Edit Note)
    humanNotes: c.human_notes || {}, // one note per action: Shortlisted, Human Review, Rejected
    availability: c.availability,
    skills: c.skills || [],
    education: c.education || [],
    experienceHistory: c.experience_history || c.experienceHistory || [],
    raw: c,
  };
}
