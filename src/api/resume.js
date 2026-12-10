import { apiGet, apiPostForm } from './client';

/**
 * Upload resumes for a selected job.
 * Frontend → FastAPI (stores the files, queues one screening job per resume).
 *
 * Requires job_id (client must select job before upload).
 */
export async function uploadResumesForScreening({ jobId, files }) {
  if (!jobId) throw new Error('Please select a job before uploading resumes.');
  if (!files?.length) throw new Error('At least one resume is required.');

  const form = new FormData();
  form.append('job_id', jobId);
  files.forEach((file) => {
    form.append('files', file);
  });

  return apiPostForm('/api/screening/upload', form);
}

/** @deprecated use uploadResumesForScreening */
export async function uploadResumeFile({ file, jobId }) {
  return uploadResumesForScreening({ jobId, files: [file] });
}

/** Profile screenings used this month, with the plan's allowance (from the server). */
export const fetchScreeningUsage = () => apiGet('/api/screening/usage');
