/*
 * The first-login Platform Tour: a flat list of steps. Each step opens a dashboard route and spotlights one real UI element
 * on it, found through its `data-tour` attribute. A page with several things to explain gets several steps (one per
 * element), so the spotlight always sits on what the text describes.
 *
 *   target          CSS selector of the element to spotlight (the first visible match is used).
 *   fallbackTarget  used when `target` never appears, e.g. a table row when there is no data yet.
 *   fallbackBody    the text shown with `fallbackTarget`, since the normal text may not make sense without the element.
 *
 * A step whose elements are all missing still shows its text (centered, without a spotlight), so the tour never breaks.
 */
export const TOUR_STEPS = [
  // 1. Dashboard
  {
    section: 'Dashboard',
    route: '/dashboard',
    target: '[data-tour="dash-stats"]',
    title: 'Your hiring at a glance',
    body: 'See your key numbers: jobs added, candidates screened, resumes awaiting review and the average match score.',
  },
  {
    section: 'Dashboard',
    route: '/dashboard',
    target: '[data-tour="dash-chart"]',
    title: 'Screening trend',
    body: 'Watch how many candidates were screened and recommended over time. Switch the period to compare weeks and months.',
  },
  {
    section: 'Dashboard',
    route: '/dashboard',
    target: '[data-tour="dash-pipeline"]',
    title: 'Hiring pipeline',
    body: 'Follow your candidates through each stage of the hiring process and see where they are today.',
  },
  {
    section: 'Dashboard',
    route: '/dashboard',
    target: '[data-tour="dash-recent"]',
    title: 'Recent candidates',
    body: 'The latest screened candidates show up here, so you can jump straight to the ones that need your attention.',
  },

  // 2. Candidates
  {
    section: 'Candidates',
    route: '/candidates',
    target: '[data-tour="candidates-search"]',
    title: 'Search candidates',
    body: 'Search candidates by name or skill to quickly find the right applicant.',
  },
  {
    section: 'Candidates',
    route: '/candidates',
    target: '[data-tour="candidates-recommendation"]',
    title: 'Filter recommendations',
    body: 'Filter candidates by recommendation to quickly identify the strongest applicants.',
  },
  {
    section: 'Candidates',
    route: '/candidates',
    target: '[data-tour="candidate-report"]',
    fallbackTarget: '[data-tour="candidates-table"]',
    title: 'View the full AI report',
    body: "Open a candidate's full AI report to understand their skills, compatibility score, and evaluation.",
    fallbackBody:
      'An AI report becomes available after a candidate has been screened. Once you screen resumes, open any candidate from this list to read their full report.',
  },
  {
    section: 'Candidates',
    route: '/candidates',
    target: '[data-tour="candidates-csv"]',
    title: 'Download CSV',
    body: 'Download your candidate list as a CSV file for reporting and further analysis.',
  },

  // 3. Jobs
  {
    section: 'Jobs',
    route: '/jobs',
    target: '[data-tour="jobs-tabs"]',
    title: 'Jobs by status',
    body: 'Switch between all, published, draft, closed and on-hold jobs to find the posting you need.',
  },
  {
    section: 'Jobs',
    route: '/jobs',
    target: '[data-tour="jobs-search"]',
    title: 'Search and sort',
    body: 'Find a job by its title or ID, and sort the list the way you prefer.',
  },
  {
    section: 'Jobs',
    route: '/jobs',
    target: '[data-tour="jobs-first"]',
    fallbackTarget: '[data-tour="jobs-create"]',
    title: 'Open and manage a job',
    body: 'Each job shows its status and how many candidates were screened. Open a job to view or edit it.',
    fallbackBody: 'Your job postings will be listed here with their status and screened candidates. Use Create Job to add your first one.',
  },

  // 4. Create Job
  {
    section: 'Create Job',
    route: '/jobs/create',
    target: '[data-tour="job-ai"]',
    title: 'Draft it with AI',
    body: 'Describe the role in a sentence or two and AI writes the full job posting for you to review.',
  },
  {
    section: 'Create Job',
    route: '/jobs/create',
    target: '[data-tour="job-basic"]',
    title: 'Add the job details',
    body: 'Fill in the title, location, requirements and description. Clear details help the AI match resumes more accurately.',
  },
  {
    section: 'Create Job',
    route: '/jobs/create',
    target: '[data-tour="job-actions"]',
    title: 'Save or publish',
    body: 'Save as a draft to finish later, or publish the job so you can start screening resumes for it.',
  },

  // 5. Resume Screening
  {
    section: 'Resume Screening',
    route: '/resume-screening',
    target: '[data-tour="screen-job"]',
    title: 'Choose a job',
    body: 'Pick the job you are hiring for. Every resume is scored against it.',
  },
  {
    section: 'Resume Screening',
    route: '/resume-screening',
    target: '[data-tour="screen-upload"]',
    title: 'Upload resumes',
    body: 'Drop in the resumes you want screened. How many files you can upload at once, and which file types, depends on your plan.',
  },
  {
    section: 'Resume Screening',
    route: '/resume-screening',
    target: '[data-tour="screen-start"]',
    title: 'Start the AI analysis',
    body: 'The AI scores each candidate against the job, so you can see who fits best and shortlist faster.',
  },

  // 6. Automation
  {
    section: 'Automation',
    route: '/automation',
    target: '[data-tour="auto-flow"]',
    title: 'How your agents work together',
    body: 'AI agents hand work to each other step by step. Agents that are switched off are skipped in the chain.',
  },
  {
    section: 'Automation',
    route: '/automation',
    target: '[data-tour="auto-agents"]',
    title: 'Switch agents on or off',
    body: 'Turn agents on to take over repetitive recruitment tasks, and see which ones are available or coming soon.',
  },

  // 7. Hiring Activity
  {
    section: 'Hiring Activity',
    route: '/hiring-activity',
    target: '[data-tour="activity-filters"]',
    title: 'Filter by activity type',
    body: 'Show everything, or focus on one kind of activity such as uploads, screenings, shortlists or reviews.',
  },
  {
    section: 'Hiring Activity',
    route: '/hiring-activity',
    target: '[data-tour="activity-range"]',
    title: 'Date range',
    body: 'This is the period the activity below covers. Open it to see Today, This week, This month, Since purchase, or pick your own dates.',
  },
  {
    section: 'Hiring Activity',
    route: '/hiring-activity',
    target: '[data-tour="activity-feed"]',
    title: 'Your activity feed',
    body: 'Every action in your hiring process, grouped by day, so you can track progress at a glance.',
  },

  // 8. Settings
  {
    section: 'Settings',
    route: '/settings',
    target: '[data-tour="settings-menu"]',
    title: 'Settings menu',
    body: 'Switch between your profile, company, user management, notifications, and subscription and billing.',
  },
  {
    section: 'Settings',
    route: '/settings',
    target: '[data-tour="settings-profile"]',
    title: 'Your profile',
    body: "Update your name, phone number and photo. Your email is your login, so it can't be changed here.",
  },
];

// The tour starts by itself the first time a new account reaches the dashboard (see PlatformTour). The server remembers
// that it was finished or skipped (users.tour_completed). These two browser-side keys only cover a refresh mid-tour and
// a failed save, so the tour never loops.
export const TOUR_STEP_KEY = 'hirescop_tour_step';
export const tourDoneKey = (userId) => `hirescop_tour_done_${userId}`;
