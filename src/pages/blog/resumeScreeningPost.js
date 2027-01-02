/* Words for /blog/top-best-ai-resume-screening-software, exactly as written in "Blog - 1. Top 10 Best AI Resume Screening
 * Software For 2027 - DD.pdf". The owner asked for the document's text as it is; change wording there first.
 * Prices and product details are the document's: confirm them with each maker before changing the "Last updated" date.
 */
export const PATH = '/blog/top-best-ai-resume-screening-software';
export const TITLE = 'Top 10 Best AI Resume Screening Software for 2027';
export const HEADING = 'Top 10 Best AI Resume Screening Software For 2027';
export const META_DESCRIPTION =
  'Compare the top 10 best AI resume screening software for 2027, including key features, pros, cons and ideal users, so you can find the right fit for your team.';
export const PUBLISHED = '2026-12-28';

export const BENEFITS = [
  ['Saves time:', 'Reduces the amount of time you spend reviewing resumes and allows you to concentrate on engaging with candidates.'],
  ['Keeps checks consistent:', 'Every resume is compared with the same requirements.'],
  ['Shows gaps early:', 'You know what to ask before the interview.'],
  ['Handles volume:', 'Even during a busy week, you can take time to properly analyse.'],
  ['Helps teams agree:', 'Scores and summaries give hiring managers something clear to discuss.'],
];

export const STEPS = [
  'You add a job description with must-have and good-to-have skills.',
  'You upload resumes or collect applications.',
  'The AI reads skills, experience and career history.',
  'It scores or ranks each profile against the role.',
  'You review the results and choose whom to interview.',
];

export const COMPARISON = [
  ['HireScop', 'Focused, easy screening', 'Free plan, then paid tiers'],
  ['Manatal', 'Affordable ATS with AI', 'Per user'],
  ['Zoho Recruit', 'Zoho users and agencies', 'Free and per-user plans'],
  ['Workable', 'All-in-one hiring', 'By company size, plus AI credits'],
  ['Greenhouse', 'Structured hiring', 'Custom quote'],
  ['Ashby', 'Data-driven scaling teams', 'By company size or quote, plus AI credits'],
  ['Eightfold AI', 'Large enterprises', 'Custom quote'],
  ['CVViZ', 'Sourcing and screening together', 'Paid plans'],
  ['Brainner', 'Screening on top of an ATS', 'Usage-based plans'],
  ['Skima AI', 'Matching and talent search', 'Paid plans'],
];

/* The first tool (HireScop) has its own extra paragraphs and its intro starts with a link; see the page. */
export const TOOLS = [
  {
    id: 'hirescop',
    name: 'HireScop',
    intro: ': AI-powered Resume Screening & Hiring is built for one main job: helping you understand why and who fits for a job role. It compares resumes with your job requirements and gives each candidate a score from 0 to 100. You can also see their strengths, skill gaps and career history. So you can see the reason behind it. It works for teams that need a clear shortlist without a complex hiring system. Start with the free plan and upgrade as your hiring needs grow.',
    features: 'Candidate Report, Executive Summary, Candidate Strengths, 100-Point Evaluation, Risk / Gap Flags, Career Progression and Role-specific Interview Questions.',
    pros: [
      'Get a match score with clear reasons behind it.',
      'Start with 10 free profile screenings per month. No card needed.',
      'Get role-based questions to help plan interviews.',
      'Check gap flags to see what needs a closer look.',
      'Pick the Starter (100 profiles/month) or Growth (300 profiles/month) plan based on your needs.',
    ],
    cons: [
      'The free plan includes only the Candidate Report, Executive Summary and Candidate Strengths',
      'Advanced Intelligence is a separate monthly add-on on Starter and Growth',
      'Resumes are processed in batches of up to 10',
      'It focuses on screening, so it is not a full hiring suite',
      'It is a newer product with few public reviews so far',
    ],
    who: 'Recruitment agencies, HR and talent teams, hiring managers, campus recruiters, small businesses and founders.',
  },
  {
    id: 'manatal',
    name: 'Manatal',
    imageWidth: 1520,
    imageHeight: 832,
    image: 'manatal-dashboard', // Manatal's own homepage picture (manatal.com), saved 28 Dec 2026
    intro: 'Manatal is an applicant tracking system (ATS) and recruitment CRM with AI candidate scoring.',
    features: 'AI scoring and recommendations, resume parsing, social profile enrichment and job board posting.',
    pros: ['Low starting price, about $15 per user a month on annual billing', 'Easy pipeline management', 'Adjustable matching criteria', 'Free 14-day trial'],
    cons: ['Cost rises with each user', 'Some features need higher plans', 'Reporting may feel limited', 'More than you need for screening alone'],
    who: 'Small agencies and HR teams that want an ATS.',
    weak: 'Limited depth in reporting for larger teams.',
  },
  {
    id: 'zoho-recruit',
    name: 'Zoho Recruit',
    image: 'zoho-recruit-dashboard', // Zoho's own product picture (zoho.com/recruit), saved 28 Dec 2026
    imageWidth: 1520,
    imageHeight: 702,
    intro: 'Zoho Recruit serves both company HR teams and staffing agencies. Its AI assistant is called Zia.',
    features: 'Zia candidate matching, applicant tracking, resume parsing and workflow automation.',
    pros: ['Free plan for one active job', 'Many ways to customise', 'Works well with other Zoho apps', 'Separate edition for agencies'],
    cons: ['AI matching sits on a higher tier', 'Setup can take time', 'Per-user fees add up', 'The many settings can confuse new users'],
    who: 'Agencies and HR teams already using Zoho.',
    weak: 'The free and entry plans do not give you the full matching experience.',
  },
  {
    id: 'workable',
    name: 'Workable',
    image: 'workable-dashboard', // Workable's own product picture (workable.com), saved 28 Dec 2026
    imageWidth: 1208,
    imageHeight: 720,
    intro: 'Workable is a full hiring platform with a screening assistant and optional AI agents.',
    features: 'AI screening against set criteria, candidate summaries, job distribution and interview scheduling.',
    pros: ['Sourcing, screening and tracking in one place', 'Screening assistant included in recruiting plans', 'Good for teamwork with hiring managers', 'Published starting prices'],
    cons: ['Starts around $299 a month, billed annually, for 1 to 20 employees', 'Price changes with company size', 'Heavier AI agent use needs credits', 'Some add-ons cost extra'],
    who: 'Growing companies that want one hiring system.',
    weak: 'Expensive for teams that hire only now and then.',
  },
  {
    id: 'greenhouse',
    name: 'Greenhouse',
    image: 'greenhouse-dashboard', // the maker's own picture (greenhouse.com), saved 28 Dec 2026
    imageWidth: 960,
    imageHeight: 680,
    intro: 'Greenhouse is known for structured hiring, where every interviewer judges against the same scorecard.',
    features: 'Talent Matching, scorecards, interview kits, scheduling and reporting.',
    pros: ['Strong, repeatable hiring process', 'Talent Matching is listed on all plans', 'Many integrations', 'Detailed reports'],
    cons: ['No public prices', 'Setup needs planning', 'Too heavy for very small teams', 'Some fraud and automation features need higher plans'],
    who: 'Mid-size and large companies with many interviewers.',
    weak: 'You cannot compare cost without talking to sales.',
  },
  {
    id: 'ashby',
    name: 'Ashby',
    image: 'ashby-dashboard', // the maker's own picture (ashbyhq.com/analytics), saved 28 Dec 2026
    imageWidth: 1386,
    imageHeight: 756,
    intro: 'Ashby joins ATS, CRM, scheduling and analytics, with AI-assisted application review.',
    features: 'Criteria-based application review, talent rediscovery, fraud detection and analytics.',
    pros: ['You define the screening criteria', 'Strong analytics', 'Helpful scheduling tools', 'Finds earlier applicants for new roles'],
    cons: ['Application review uses AI credits', 'Entry pricing starts around $300 a month and grows with headcount', 'Takes time to learn', 'Best value needs regular hiring'],
    who: 'Startups and scaling companies with a dedicated talent team.',
    weak: 'Credits and add-ons make budgeting harder.',
  },
  {
    id: 'eightfold-ai',
    name: 'Eightfold AI',
    image: 'eightfold-ai-dashboard', // the maker's own picture (eightfold.ai), saved 28 Dec 2026
    imageWidth: 1520,
    imageHeight: 870,
    intro: 'Eightfold AI is a talent intelligence platform that looks at skills for hiring and internal moves.',
    features: 'Skills-based matching, internal mobility and workforce planning.',
    pros: ['Looks beyond job titles and keywords', 'Useful for internal hiring', 'Suits very large applicant pools', 'Supports long-term workforce planning'],
    cons: ['Custom pricing only', 'Complex for small organisations', 'Works best with mature HR data', 'Less manual control over matching'],
    who: 'Large enterprises.',
    weak: 'Far more platform than a small team needs.',
  },
  {
    id: 'cvviz',
    name: 'CVViZ',
    image: 'cvviz-dashboard', // the maker's own picture (cvviz.com), saved 28 Dec 2026
    imageWidth: 800,
    imageHeight: 472,
    intro: 'CVViZ combines AI screening with sourcing and applicant tracking.',
    features: 'Contextual screening, candidate ranking, resume parsing and job board posting.',
    pros: ['Reads context, not only keywords', 'Sourcing and screening together', 'Well rated for ease of use', 'Free trial available'],
    cons: ['Published prices differ between listing sites', 'Some users report parsed profiles need manual fixes', 'Limited multilingual workflows, according to reviews', 'Limited career page design control'],
    who: 'Recruiting firms and small to mid-size talent teams.',
    weak: 'You should test parsing with your own resume formats.',
  },
  {
    id: 'brainner',
    name: 'Brainner',
    image: 'brainner-dashboard', // the maker's own picture (brainner.ai), saved 28 Dec 2026
    imageWidth: 1520,
    imageHeight: 720,
    intro: 'Brainner focuses on screening and works alongside your ATS.',
    features: 'Custom criteria, ranked applicants, reasons for each criterion and applicant fraud detection.',
    pros: ['Explains rankings with evidence', 'Connects with ATS tools such as Lever', 'Fraud checks built in', 'Trial available'],
    cons: ['Not a complete ATS', 'Pricing details are not consistent across sources', 'Extra candidates can need extra credits', 'Small base of reviews on some sites'],
    who: 'Talent teams with high application volume and an existing ATS.',
    weak: 'You will need another system to manage the full hiring process.',
  },
  {
    id: 'skima-ai',
    name: 'Skima AI',
    image: 'skima-ai-dashboard', // the maker's own picture (skima.ai), saved 28 Dec 2026
    imageWidth: 1520,
    imageHeight: 774,
    intro: 'Skima AI offers candidate matching and search for recruiters.',
    features: 'AI Matching Score with reasoning, resume parsing, AI search and job description tools.',
    pros: ['Explains its match score', 'Helps search your existing candidate database', 'Offers an API and integrations', 'Covers parsing and matching together'],
    cons: ['Listed prices vary widely, so you need a quote', 'Higher plans may not fit small budgets', 'No mobile app, according to one software listing', 'Fewer public reviews than older platforms'],
    who: 'Agencies and in-house teams with large resume databases.',
    weak: 'Unclear pricing makes early comparison difficult.',
  },
];

export const WHY = [
  ['You see the reasons.', 'Strengths, gaps and career history sit next to the score.'],
  ['You can test it first.', 'Run real profiles on the free plan.'],
  ['You move from screening to interview.', 'Suggested questions follow from the role.'],
  ['You stay in charge.', 'The AI advises and people decide.'],
];

export const CHOOSE = [
  ['Do you need screening only, or a full ATS?', 'This one answer narrows your list fast.'],
  ['Can it explain a score?', 'Avoid results you cannot check.'],
  ['What will a normal month cost?', 'Include seats, credits and add-ons.'],
  ['Can you test real resumes?', 'Compare the AI shortlist with your own.'],
  ['How is candidate data handled?', 'Ask about storage, deletion and access.'],
];

export const FAQS = [
  ['1. Which is the best AI resume screening software in 2027?', 'It depends on your hiring needs. HireScop suits teams that want clear, focused screening. Larger companies that need a full hiring system may prefer another tool on this list.'],
  ['2. What are AI candidate screening platforms?', 'They are systems that assess applicants against role requirements. When comparing the best AI candidate screening software platforms, check explanations, data protection and human review.'],
  ['3. How is automated screening different from manual screening?', 'Software compares many resumes in the same way and in less time. A person still needs to check context and decide. The best automated resume screening software tools support both.'],
  ['4. Is AI resume screening accurate?', 'It depends on the resume quality and how clearly you write the job requirements. Test any tool on past roles before you rely on it.'],
  ['5. Can AI screening remove hiring bias?', 'No. It can make checks more consistent, but it can also repeat unfair patterns. Regular human review is essential.'],
  ['6. Is there a free AI resume screener?', 'Yes. HireScop has a free plan with 10 profile screenings a month. Some other tools offer limited free plans or trials.'],
  ['7. Can small businesses use AI screening software?', 'Yes. Small teams should look for a simple setup, a free way to test and pricing that matches how often they hire.'],
  ['8. Does AI screening replace recruiters?', 'No. It handles first-level comparison. Recruiters still speak with candidates, judge fit and make offers with hiring managers.'],
  ['9. What is the difference between an ATS and a resume screener?', 'An ATS manages applications through every hiring stage. A screener focuses on judging fit. Some products do both.'],
  ['10. How can candidates avoid being missed by AI screening?', 'Use a clean layout, plain headings and honest details about your skills and results. Match your wording to the job only where it is true.'],
];
