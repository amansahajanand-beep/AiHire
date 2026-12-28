import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, Loader2, MapPin, Plus, Save, Send, Sparkles } from 'lucide-react';
import Card from '../components/ui/Card';
import { useAppDispatch } from '../store/hooks';
import useJobs from '../hooks/useJobs';
import usePlanUsage from '../hooks/usePlanUsage';
import useSkillSuggestions, { skillKey } from '../hooks/useSkillSuggestions';
import { getPlanInfo } from '../utils/planInfo';
import { DetailSkeleton } from '../components/ui/Skeleton';
import { generateJobDescription, getJob } from '../api/jobs';
import { createJobThunk, updateJobThunk } from '../store/slices/jobsSlice';
import { invalidateHiringData } from '../store';

const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'];

// The same wording the backend returns (app/job_prompt.py), so the warning reads the same whichever side catches it.
const AI_PROMPT_EMPTY = 'Please enter a job description or job-related prompt.';
const AI_PROMPT_INVALID = 'Please enter a valid job-related prompt to generate a job post.';
// The same wording the backend returns (JobCreate in app/schemas.py), so the problem reads the same whichever side catches it.
const TITLE_REQUIRED = 'Job title is required.';
const TITLE_TOO_SHORT = 'Job title must be at least 2 characters.';
const validateTitle = (title) => {
  const t = title.trim();
  if (!t) return TITLE_REQUIRED;
  return t.length < 2 ? TITLE_TOO_SHORT : '';
};
const NO_CHANGES_MESSAGE = 'No changes detected. Your job is already up to date.';

// What counts as "the job as the user left it": every editable field with surrounding spaces ignored, and the employment
// types as a set (the order they were clicked in does not matter). Two forms with the same snapshot are the same job.
const snapshotOf = (f) =>
  JSON.stringify({
    title: f.title.trim(),
    department: f.department.trim(),
    location: f.location.trim(),
    types: [...f.types].sort(),
    experience: f.experience.trim(),
    description: f.description.trim(),
    skills: f.skills.trim(),
    responsibilities: f.responsibilities.trim(),
    qualifications: f.qualifications.trim(),
  });

const inputClass =
  'w-full h-10 px-3 text-ui text-slate-900 placeholder:text-slate-500 border border-slate-200 rounded-xl bg-white shadow-[0_1px_2px_rgba(18,18,28,0.03)] focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400';
const textareaClass =
  'w-full px-3 py-2.5 text-ui text-slate-900 placeholder:text-slate-500 border border-slate-200 rounded-xl bg-white shadow-[0_1px_2px_rgba(18,18,28,0.03)] focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 resize-y';
const labelClass = 'field-label block mb-1.5';

function Section({ number, title, subtitle, aside, children, ...rest }) {
  return (
    <Card padding={false} {...rest}>
      <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-100">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono text-meta font-semibold text-indigo-600 bg-indigo-50 rounded-md px-1.5 py-1">{number}</span>
          <div className="min-w-0">
            <h2 className="card-title">{title}</h2>
            <p className="text-meta text-slate-500 mt-0.5">{subtitle}</p>
          </div>
        </div>
        {aside}
      </div>
      <div className="p-6">{children}</div>
    </Card>
  );
}

export default function CreateJob() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const isEdit = Boolean(editId);
  const [loadingJob, setLoadingJob] = useState(isEdit);
  // A new job past the plan's job limit (Free 1, Starter 10, Growth 20): go back to Jobs, which opens the Upgrade Plan popup.
  // The server refuses the job as well, so typing the address by hand gets nowhere.
  const { jobs: allJobs, loading: jobsLoading } = useJobs();
  const { plan: planName } = usePlanUsage();
  const jobCapInfo = getPlanInfo(planName).jobs;
  const atJobLimit = !isEdit && !jobsLoading && jobCapInfo && !jobCapInfo.unlimited && allJobs.length >= jobCapInfo.value;
  useEffect(() => {
    if (atJobLimit) navigate('/jobs', { replace: true, state: { jobCreated: true } });
  }, [atJobLimit, navigate]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [form, setForm] = useState({
    title: '', department: '', location: '', types: ['Full-time'],
    experience: '', description: '', skills: '', responsibilities: '', qualifications: '',
  });
  const suggested = useSkillSuggestions({ title: form.title, experience: form.experience, skills: form.skills });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [titleError, setTitleError] = useState('');
  // Edit Job only: the job as it was last loaded or saved, and whether the user just tried to save without changing it.
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [noChangeTried, setNoChangeTried] = useState(false);
  const saveInFlight = useRef(false);

  useEffect(() => {
    if (!editId) return undefined;
    let cancelled = false;
    setLoadingJob(true);
    setLoadFailed(false);
    setError('');
    getJob(editId)
      .then((job) => {
        if (cancelled) return;
        const loaded = {
          title: job.title || '',
          department: job.department || '',
          location: job.location || '',
          types: job.employmentTypes?.length ? job.employmentTypes : ['Full-time'],
          experience: job.experience || '',
          description: job.description || '',
          skills: job.skills || '',
          responsibilities: job.responsibilities || '',
          qualifications: job.qualifications || '',
        };
        setForm(loaded);
        setSavedSnapshot(snapshotOf(loaded));
        setNoChangeTried(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadFailed(true);
        setError(err.message || 'Job not found');
      })
      .finally(() => {
        if (!cancelled) setLoadingJob(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editId]);

  // Select / deselect one employment type; the list keeps the option order, whatever order they were clicked in.
  const toggleType = (type) =>
    setForm((cur) => ({ ...cur, types: EMPLOYMENT_TYPES.filter((t) => (t === type ? !cur.types.includes(t) : cur.types.includes(t))) }));
  const handleChange = (e) => {
    if (e.target.name === 'title') setTitleError('');
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const [aiPrompt, setAiPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiDone, setAiDone] = useState(false);

  const handleGenerate = async () => {
    const prompt = aiPrompt.trim();
    // Cheap checks here; whether the text is really about a job is decided by the backend (job_prompt.py), which also
    // guards direct API calls, and its message is shown below.
    if (!prompt) {
      setAiError(AI_PROMPT_EMPTY);
      return;
    }
    if ((prompt.match(/\p{L}/gu) || []).length < 2) {
      setAiError(AI_PROMPT_INVALID);
      return;
    }
    const hadDraft = aiDone;
    setGenerating(true);
    setAiError('');
    setAiDone(false);
    try {
      const jd = await generateJobDescription(prompt);
      setForm({
        title: jd.title || '',
        department: jd.department || '',
        location: jd.location || '',
        types: EMPLOYMENT_TYPES.includes(jd.employmentType) ? [jd.employmentType] : ['Full-time'],
        experience: jd.experience || '',
        description: jd.description || '',
        skills: jd.skills || '',
        responsibilities: jd.responsibilities || '',
        qualifications: jd.qualifications || '',
      });
      setAiDone(true);
      // The draft is filled in, but the AI sometimes leaves the title out; say so on the field now, not at Publish time.
      setTitleError(validateTitle(jd.title || '') ? 'The AI did not suggest a job title. Please enter one.' : '');
    } catch (err) {
      setAiError(err.message || 'Could not generate the job description');
      // A refused prompt leaves the form untouched, so an earlier draft is still there.
      if (err.status === 422) setAiDone(hadDraft);
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async (action) => {
    if (form.types.length === 0) {
      setError('Select at least one employment type.');
      return;
    }
    // A usable title is needed to create or update a job; say exactly that, under the Job Title field.
    const titleProblem = validateTitle(form.title);
    if (titleProblem) {
      setTitleError(titleProblem);
      setError('');
      document.getElementById('job-title')?.focus();
      return;
    }
    // Edit Job: nothing changed since the job was loaded (or last saved) means nothing to send and nothing to celebrate.
    if (isEdit && savedSnapshot !== null && snapshotOf(form) === savedSnapshot) {
      setError('');
      setNoChangeTried(true);
      return;
    }
    // One save at a time, even for a fast double click (the button's disabled state lags a render behind).
    if (saveInFlight.current) return;
    saveInFlight.current = true;
    setNoChangeTried(false);
    setSaving(true);
    setError('');
    try {
      if (isEdit) {
        await dispatch(
          updateJobThunk({
            jobId: editId,
            payload: {
              title: form.title.trim(),
              department: form.department,
              location: form.location,
              employmentTypes: form.types,
              experience: form.experience,
              description: form.description,
              skills: form.skills,
              responsibilities: form.responsibilities,
              qualifications: form.qualifications,
            },
          })
        ).unwrap();
        // Only now has the backend confirmed the save: what was saved is the new baseline.
        setSavedSnapshot(snapshotOf(form));
        invalidateHiringData(dispatch);
        navigate('/jobs', { state: { notice: 'Job updated successfully' } });
        return;
      }
      await dispatch(
        createJobThunk({
          title: form.title.trim(),
          department: form.department,
          location: form.location,
          employmentTypes: form.types,
          experience: form.experience,
          description: form.description,
          skills: form.skills,
          responsibilities: form.responsibilities,
          qualifications: form.qualifications,
          status: action === 'draft' ? 'Draft' : 'Published',
        })
      ).unwrap();
      invalidateHiringData(dispatch);
      navigate('/jobs', { state: { jobCreated: true } });
    } catch (err) {
      // The server names the field in its message; show those under the title like the page's own check does.
      if (err.message === TITLE_REQUIRED || err.message === TITLE_TOO_SHORT) setTitleError(err.message);
      else setError(err.message || 'Failed to save job');
    } finally {
      saveInFlight.current = false;
      setSaving(false);
    }
  };

  const addSuggestedSkill = (skill) => {
    const list = form.skills.split(',').map((x) => x.trim()).filter(Boolean);
    if (list.some((x) => skillKey(x) === skillKey(skill))) return;
    setForm({ ...form, skills: [...list, skill].join(', ') });
  };

  // Live checklist for the "Screening readiness" card (derived from what has been typed so far).
  const skillCount = form.skills.split(',').map((x) => x.trim()).filter(Boolean).length;
  const readiness = [
    { label: 'Job title', done: form.title.trim().length > 0 },
    { label: 'Department & location', done: Boolean(form.department.trim() && form.location.trim()) },
    { label: 'Experience required', done: form.experience.trim().length > 0 },
    { label: 'At least 3 required skills', done: skillCount >= 3 },
    { label: 'Responsibilities & qualifications', done: Boolean(form.responsibilities.trim() && form.qualifications.trim()) },
    { label: 'Description over 200 characters', done: form.description.trim().length > 200 },
  ];
  const readyPct = Math.round((readiness.filter((r) => r.done).length / readiness.length) * 100);

  if (isEdit && loadingJob) return <DetailSkeleton label="Loading job" />;

  const primaryBtn =
    'btn-3d btn-primary-3d inline-flex items-center gap-2 px-4 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-ui font-semibold disabled:opacity-50';
  // The Save as Draft / Publish Job / Update Job row: one shared size, weight, border and bottom edge so the buttons match.
  // Side by side they share the row equally on phones and keep a common minimum width from sm up; labels never wrap or clip.
  const pairBase =
    'btn-3d btn-pair-3d inline-flex items-center justify-center gap-1.5 sm:gap-2 flex-1 sm:flex-none sm:min-w-[9.5rem] h-9 px-3 sm:px-4 rounded-xl border text-ui font-semibold whitespace-nowrap disabled:opacity-50';
  const pairOutlineBtn = `${pairBase} btn-secondary-3d bg-white border-slate-200 text-slate-800 hover:bg-slate-50`;
  const pairPrimaryBtn = `${pairBase} btn-primary-3d bg-indigo-600 hover:bg-indigo-700 border-transparent text-white`;

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <button
            onClick={() => navigate('/jobs')}
            className="btn-3d btn-secondary-3d inline-flex items-center gap-1.5 pl-3 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-ui font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap mb-4"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Jobs
          </button>
          <h1 className="font-bold text-slate-900 tracking-tight">{isEdit ? 'Edit Job' : 'Create Job'}</h1>
          <p className="page-subtitle">
            {isEdit
              ? 'Update this job posting.'
              : 'Add a new job posting to start screening candidates.'}
          </p>
        </div>

        <div data-tour="job-actions" className="flex w-full sm:w-auto items-stretch sm:items-center gap-3 shrink-0">
          {isEdit ? (
            <button onClick={() => handleSave('update')} disabled={saving || loadFailed} className={pairPrimaryBtn}>
              <Save className="w-3.5 h-3.5" /> {saving ? 'Updating...' : 'Update Job'}
            </button>
          ) : (
            <>
              <button onClick={() => handleSave('draft')} disabled={saving} className={pairOutlineBtn}>
                <Save className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.8} /> Save as Draft
              </button>
              <button onClick={() => handleSave('publish')} disabled={saving} className={pairPrimaryBtn}>
                <Send className="w-3.5 h-3.5" /> {saving ? 'Publishing...' : 'Publish Job'}
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="text-ui text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
          {error}
        </div>
      )}
      {/* Shown only while the form still matches the saved job: as soon as something is edited it goes away. */}
      {isEdit && noChangeTried && savedSnapshot !== null && snapshotOf(form) === savedSnapshot && (
        <div role="status" className="text-ui text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-3">
          {NO_CHANGES_MESSAGE}
        </div>
      )}

      {!isEdit && (
        <div data-tour="job-ai" className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 to-white p-5">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-white border border-indigo-100 flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="card-title">Generate Job Details with AI</h2>
              <p className="text-meta text-slate-500 mt-0.5">
                Describe the role and AI drafts the full job posting. Review it below, then publish.
              </p>
              <textarea
                aria-label="Describe the job"
                value={aiPrompt}
                onChange={(e) => {
                  setAiPrompt(e.target.value);
                  if (aiError) setAiError('');
                }}
                rows={3}
                maxLength={2000}
                disabled={generating}
                aria-invalid={aiError ? true : undefined}
                placeholder="e.g. Senior React developer for a fintech startup, remote in India, 5+ years, needs TypeScript and AWS"
                className={`${textareaClass} mt-3`}
              />
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="button" onClick={handleGenerate} disabled={generating || saving} className={primaryBtn}>
                  <Sparkles className="w-3.5 h-3.5" /> {generating ? 'Generating...' : aiDone ? 'Regenerate' : 'Generate job description'}
                </button>
                {aiDone && !generating && (
                  <span className="text-meta text-emerald-700">Draft filled in below. Edit anything, then publish.</span>
                )}
                {aiError && <span role="alert" className="text-meta text-red-600">{aiError}</span>}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <Section data-tour="job-basic" number="01" title="Basic Information" subtitle="Core details recruiters and AI will use">
            <div className="space-y-4">
              <div>
                <label className={labelClass} htmlFor="job-title">Job Title <span className="text-red-500">*</span></label>
                <input
                  id="job-title"
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  placeholder="e.g. Senior Frontend Developer"
                  aria-invalid={titleError ? true : undefined}
                  aria-describedby={titleError ? 'job-title-error' : undefined}
                  className={titleError ? `${inputClass} !border-red-400 focus:!ring-red-100 focus:!border-red-400` : inputClass}
                />
                {titleError && <p id="job-title-error" role="alert" className="mt-1.5 text-meta text-red-600">{titleError}</p>}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1.1fr] gap-4">
                <div>
                  <label className={labelClass} htmlFor="job-department">Department</label>
                  <input
                    id="job-department"
                    name="department"
                    value={form.department}
                    onChange={handleChange}
                    placeholder="e.g. Engineering"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="job-location">Location</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" strokeWidth={1.8} />
                    <input
                      id="job-location"
                      name="location"
                      value={form.location}
                      onChange={handleChange}
                      placeholder="e.g. Remote, NY"
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </div>
                <div className="md:col-span-2 xl:col-span-1">
                  <span className={labelClass} id="job-employment-label">Employment Type <span className="font-normal text-slate-500">(select one or more)</span></span>
                  <div role="group" aria-labelledby="job-employment-label" className="grid grid-cols-2 gap-1 p-1 min-h-10 rounded-xl bg-slate-100 border border-slate-200/70 sm:flex sm:flex-wrap">
                    {EMPLOYMENT_TYPES.map((type) => {
                      const on = form.types.includes(type);
                      return (
                        <button
                          key={type}
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          onClick={() => toggleType(type)}
                          className={`inline-flex h-10 sm:h-8 min-w-[5.5rem] sm:flex-1 items-center justify-center gap-1 px-2 text-meta font-medium rounded-lg whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                            on
                              ? 'bg-white text-indigo-700 shadow-[0_1px_2px_rgba(18,18,28,0.1)]'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {on && <Check className="h-3 w-3 shrink-0" strokeWidth={3} aria-hidden="true" />}
                          {type}
                        </button>
                      );
                    })}
                  </div>
                  {form.types.length === 0 && <p role="alert" className="mt-1.5 text-meta text-rose-600">Select at least one employment type.</p>}
                </div>
              </div>
              <div className="md:w-1/2 xl:w-[calc(50%-0.5rem)]">
                <label className={labelClass} htmlFor="job-experience">Experience Required</label>
                <input
                  id="job-experience"
                  name="experience"
                  value={form.experience}
                  onChange={handleChange}
                  placeholder="e.g. 5+ years"
                  className={inputClass}
                />
              </div>
            </div>
          </Section>

          <Section number="02" title="Requirements" subtitle="Skills and criteria for screening">
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <label className={labelClass} htmlFor="job-skills">Required Skills</label>
                  <span className="text-meta text-slate-500 mb-1.5">Separate skills with commas</span>
                </div>
                <input
                  id="job-skills"
                  name="skills"
                  value={form.skills}
                  onChange={handleChange}
                  placeholder="e.g. React, TypeScript, Node.js"
                  className={inputClass}
                />
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-meta text-slate-500 mr-1">
                    <Sparkles className="w-3 h-3 text-indigo-500" /> Suggested
                  </span>
                  {suggested.status === 'idle' && form.title.trim().length < 2 && (
                    <span className="text-meta text-slate-500">Enter a job title to get AI suggestions.</span>
                  )}
                  {suggested.status === 'loading' && (
                    <span role="status" className="inline-flex items-center gap-1.5 h-8 text-meta text-slate-500">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" aria-hidden="true" /> Generating skills...
                    </span>
                  )}
                  {suggested.status === 'error' && (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <span role="alert" className="text-meta text-red-600">{suggested.error}</span>
                      <button type="button" onClick={suggested.retry} className="text-meta font-semibold text-indigo-600 hover:text-indigo-700">Retry</button>
                    </span>
                  )}
                  {suggested.status === 'done' && suggested.suggestions.length === 0 && (
                    <span className="text-meta text-slate-500">
                      No more suggestions for this job title.
                    </span>
                  )}
                  {suggested.suggestions.map((skill) => (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => addSuggestedSkill(skill)}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-dashed border-slate-300 bg-white text-meta text-slate-700 hover:border-indigo-300 hover:text-indigo-700 hover:bg-indigo-50/50 transition-colors"
                    >
                      <Plus className="w-3 h-3" /> {skill}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass} htmlFor="job-responsibilities">Responsibilities</label>
                  <textarea
                    id="job-responsibilities"
                    name="responsibilities"
                    value={form.responsibilities}
                    onChange={handleChange}
                    rows={6}
                    placeholder="List key responsibilities..."
                    className={`${textareaClass} min-h-[140px]`}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="job-qualifications">Qualifications</label>
                  <textarea
                    id="job-qualifications"
                    name="qualifications"
                    value={form.qualifications}
                    onChange={handleChange}
                    rows={6}
                    placeholder="List required qualifications..."
                    className={`${textareaClass} min-h-[140px]`}
                  />
                </div>
              </div>
            </div>
          </Section>

          <Section
            number="03"
            title="Job Description"
            subtitle="Provide a detailed description for AI matching"
            aside={<span className="font-mono text-meta text-slate-500 shrink-0">{form.description.length} chars</span>}
          >
            <textarea
              id="job-description"
              name="description"
              aria-label="Job Description"
              value={form.description}
              onChange={handleChange}
              rows={10}
              placeholder="Describe the role, team, and what you're looking for..."
              className={`${textareaClass} min-h-[220px]`}
            />
          </Section>
        </div>

        <div className="space-y-4 min-w-0 xl:sticky xl:top-[76px]">
          <Card className="!p-5">
            <div className="flex items-center justify-between">
              <h3 className="card-title">Screening readiness</h3>
              <span className="eyebrow text-slate-500!">{readyPct === 100 ? 'READY' : 'IN PROGRESS'}</span>
            </div>
            <p className="mt-3 leading-none">
              <span className="text-hero font-bold tracking-tight tabular-nums text-slate-900">{readyPct}</span>
              <span className="text-ui text-slate-500 ml-0.5">%</span>
            </p>
            <div className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-indigo-600 transition-all duration-300" style={{ width: `${Math.max(readyPct, 3)}%` }} />
            </div>
            <ul className="mt-4 space-y-2.5">
              {readiness.map((item) => (
                <li key={item.label} className="flex items-center gap-2.5 text-meta">
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${
                      item.done ? 'bg-emerald-500 border-emerald-500' : 'border-slate-300 bg-white'
                    }`}
                  >
                    {item.done && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                  </span>
                  <span className={item.done ? 'text-slate-800' : 'text-slate-500'}>{item.label}</span>
                </li>
              ))}
            </ul>
          </Card>

          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white border border-indigo-100 flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              </div>
              <div>
                <p className="text-meta font-semibold text-indigo-900">HireScop tip</p>
                <p className="text-meta text-indigo-800/80 mt-1">
                  Clear skills, responsibilities, and qualifications help the AI match resumes more accurately.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
