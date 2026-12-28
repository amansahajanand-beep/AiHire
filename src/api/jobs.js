import { apiGet, apiPostJson, apiPatchJson, apiDelete } from './client';

export async function listJobs(params = {}) {
  const qs = params.status ? `?status_filter=${encodeURIComponent(params.status)}` : '';
  const jobs = await apiGet(`/api/jobs${qs}`);
  return {
    jobs: (jobs || []).map(mapJob),
    source: 'live',
  };
}

export async function createJob(job = {}) {
  const created = await apiPostJson('/api/jobs', {
    title: job.title,
    department: job.department,
    location: job.location,
    employmentTypes: toTypeList(job.employmentTypes ?? job.employmentType ?? job.type),
    experience: job.experience,
    description: job.description,
    skills: job.skills,
    responsibilities: job.responsibilities,
    qualifications: job.qualifications,
    status: job.status || 'Published',
  });
  return { ok: true, job: mapJob(created), source: 'live' };
}

/** Ask the backend AI to draft a full job posting from a short prompt (nothing is saved). */
export async function generateJobDescription(prompt) {
  return apiPostJson('/api/jobs/generate', { prompt });
}

/** AI skill suggestions for a job title; `skills` is what is already required, so it is left out. */
export async function suggestSkills({ title, experience, skills }) {
  return apiPostJson('/api/jobs/suggest-skills', { title, experience, skills });
}

export async function getJob(jobId) {
  const job = await apiGet(`/api/jobs/${jobId}`);
  return mapJob(job);
}

export async function updateJob(jobId, payload) {
  const job = await apiPatchJson(`/api/jobs/${jobId}`, payload);
  return mapJob(job);
}

export async function deleteJob(jobId) {
  return apiDelete(`/api/jobs/${jobId}`);
}

/** A job's employment types as a list: accepts a list, a stored "Full-time, Contract" string, or a single legacy value. */
export function toTypeList(value) {
  const items = Array.isArray(value) ? value : String(value || '').split(',');
  const list = items.map((t) => String(t).trim()).filter(Boolean);
  return list.length ? list : ['Full-time'];
}

function mapJob(job) {
  const types = toTypeList(job.employment_types?.length ? job.employment_types : job.employment_type);
  return {
    id: job.id,
    jobCode: job.job_code,
    clientId: job.client_id,
    title: job.title,
    department: job.department,
    location: job.location,
    type: types.join(', '), // joined text, so lists, search and the details page keep showing a plain string
    employmentType: types.join(', '),
    employmentTypes: types,
    experience: job.experience,
    description: job.description,
    skills: job.skills,
    responsibilities: job.responsibilities,
    qualifications: job.qualifications,
    // Legacy "Archived" jobs are treated as "On Hold".
    status: job.status === 'Archived' ? 'On Hold' : job.status,
    candidates: job.candidates || 0,
    avgScore: job.avgScore || 0,
    createdOn: job.created_at,
    raw: job,
  };
}
