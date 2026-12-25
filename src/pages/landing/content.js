// Home-page copy, taken from the "Home Page - HireScop - DD" content document.

export const HERO = {
  tag: 'AI-Powered Recruitment Platform',
  h1: 'AI Recruitment Software for Smarter AI Hiring & Talent Acquisition',
  body:
    'HireScop is an AI recruitment software that analyzes candidates, compares their qualifications with job requirements, and ranks them using match scores from 0 to 100. Make faster, better-informed hiring decisions and shortlist qualified candidates in minutes rather than hours.',
};

export const STRUGGLING = {
  h2: 'Struggling to Find the Right Candidates for Your Open Positions?',
  body:
    "Finding the right candidate out of hundreds of applications can be time consuming and difficult to analyze and select good-quality applicants' CVs.\nHireScop – an AI recruitment tool – enables you to easily assess an applicant’s suitability for a role and generate an order of priority for your shortlist.\nReduce the amount of time spent on routine HR functions with an AI recruiter so you can focus on engaging with quality candidates.",
};

export const MEET = {
  h2: 'Meet HireScop: Your AI Hiring and Talent Acquisition Assistant',
  body:
    'HireScop is an AI recruiting software. It looks at applicants, highlights key skills and then assesses whether these are suitable for a particular role.\nEach applicant is given a compatibility score between 0-100 and is then added to a ranking.\nHireScop enables users to identify and summarize candidates, refine roles and develop interview questions all on one system.\nBringing AI and recruiting together, HireScop makes AI-powered talent acquisition simpler while keeping recruiters in control of every hiring decision.',
};

export const STEPS = {
  h2: 'How HireScop Simplifies AI Recruitment in 5 Steps',
  items: [
    { title: '1. Add Your Job Description and Candidate Profiles', body: 'Add your ideal candidate job requirements and upload 10 to 100 PDF resumes to start.' },
    { title: '2. AI Analyzes Every Resume', body: 'HireScop analyzes each candidate’s qualifications, experience, skills and additional information in 1.2 to 1.5 seconds against your ideal job requirements.' },
    { title: '3. Get a 0–100 Candidate Match Score', body: 'Each candidate is given an overall score (between 0 and 100) which reflects how well their qualifications match your ideal criteria.' },
    { title: '4. Review Your Ranked Candidate List', body: 'Candidates can then be viewed in order of their scores. This provides an effective way to firstly explore more highly matched candidates and their information.' },
    { title: '5. You Decide Who Moves Forward', body: 'HireScop provides valuable data and analysis about candidates, it is up to the recruiter to shortlist and recruit.' },
  ],
};

export const ACCOUNTABLE = {
  h2: 'Keep Your Recruitment Process Clear and Accountable',
  body:
    'HireScop, an artificial intelligence recruiting software, allows you to manage the selection process. Results are analyzed using AI to assess candidates, and then your team analyzes these results and makes selection decisions.',
  items: [
    { title: 'Human Review at Every Stage', body: 'With AI in recruitment, scores and a ranking are provided for each candidate. Recruiters analyze these and determine which candidates move forward.' },
    { title: 'Complete Activity History', body: 'Track screening activities, shortlisting, and rejection records of candidates with time markers and user details.' },
    { title: 'Role-Based Access Control', body: 'Add and manage staff and define their roles. Set permissions for access to the work environment and its integrations.' },
  ],
};

export const AUDIENCES = {
  h2: 'Built for Recruiters, Staffing Agencies and Talent Acquisition Teams',
  items: [
    { title: 'Staffing and Recruitment Agencies', body: 'Screen and analyze applicants using artificial intelligence for recruiting to find the best fit for several different vacancies.' },
    { title: 'Independent Recruiters and Freelancers', body: 'Analyze data more effectively and save yourself lengthy screening times.' },
    { title: 'HR and Talent Acquisition Teams', body: 'Use an ordered short-list of applicants along with match scoring and profiling through an AI-powered talent acquisition platform to help you make good appointments.' },
    { title: 'Startups and Small Businesses', body: 'Reduce the complexity of your recruitment and analyze applicants, without having to employ a big in-house recruitment department.' },
    { title: 'Technical and IT Recruiters', body: 'Assess people’s technical knowledge, along with their qualifications and experience against the criteria for specific technical jobs to find the most appropriate people.' },
    { title: 'Enterprise Recruitment Teams', body: 'Screen large volumes of resumes across departments and roles, and create ranked shortlists based on job requirements.' },
  ],
};

export const FEATURES = {
  h2: 'Key Features of\nHireScop AI Recruitment Software', // the line break after "of" is shown by .home-zoom #features h2 (white-space: pre-line)
  items: [
    { title: 'AI Resume Screener', body: 'Analyze a candidate’s skills, qualifications and experience and assess their relevance for a particular role using our AI hiring software.' },
    { title: 'AI Candidate Ranker', body: 'Candidates can be scored and ranked between 0 and 100 to reflect how well they match your desired criteria for a role.' },
    { title: 'AI Candidate Summary', body: 'Creates short candidate or applicant summaries to help recruiters understand and compare applicants more quickly and in an easy way.' },
    { title: 'AI Interview Question Generator', body: 'Creates interview questions relating to a particular role to assist in interview preparation.' },
    { title: 'AI Job Description Optimizer', body: 'Improves job descriptions to make skills, responsibilities, and hiring requirements clearer.' },
    { title: 'AI Hiring Insights (Coming Soon)', body: 'Once this is available, utilize AI recruitment analysis to further assist you in developing and making well-informed recruitment strategies.' },
  ],
};

export const WHY = {
  h2: 'Why Choose HireScop\nfor AI Recruitment and Hiring?', // line break shown by .home-zoom #why h2 (white-space: pre-line)
  items: [
    { title: 'Simplify Candidate Shortlisting', body: 'Get candidate details, including scores and ranking through an AI-powered recruiting platform so that you can easily analyze and shortlist.' },
    { title: 'Compare Candidates Consistently', body: 'Compare every candidate against the same job requirements to support a more consistent evaluation process.' },
    { title: 'Identify Suitable Talent Faster', body: 'Review highly matched candidates first and make it easier to identify potential talent for your open positions.' },
    { title: 'Make Faster Recruitment Decisions', body: 'Evaluate multiple candidates faster and reduce the time spent on repetitive recruitment tasks with AI recruitment solutions.' },
    { title: 'Keep Hiring Decisions in Your Hands', body: 'HireScop provides candidate scores, rankings, and summaries, while your recruitment team makes the final decisions.' },
    { title: 'Spend More Time Interviewing, Less Time Evaluating', body: 'Reduce time spent on repetitive candidate evaluation using a recruiting AI tool and focus more on interviewing and connecting with qualified candidates.' },
  ],
};

export const COMPARE = {
  h2: 'Traditional Recruitment vs AI Recruitment with HireScop: What Changes?',
  head: ['Recruitment Activity', 'Traditional Recruitment', 'AI Recruitment with HireScop'],
  // Text between ** ** is shown in bold (see RichText in Landing.jsx).
  rows: [
    [
      'Time Spent per Resume',
      'Manual CV review takes an estimated 5–7 minutes per resume.',
      'Our AI engine for resume screening takes about **1.2 to 1.5 seconds** per resume, with a structured candidate evaluation.',
    ],
    [
      'Screening 100 Resumes',
      'Manual resume screening takes **8 hours 20 minutes to 11 hours 40 minutes**.',
      'About **5 minutes** of AI processing (1.2 to 1.5 seconds per resume).',
    ],
    [
      'Candidate Evaluation & Documentation',
      'Recruiters review applicants by hand, note skills and experience, and keep screening records.',
      'AI candidate evaluation reports cover skills, experience, strengths and a summary.',
    ],
    [
      'Matching Candidates to Job Requirements',
      'Recruiters compare each applicant’s skills and experience to the job description by hand.',
      'AI matches candidate profiles to job requirements: qualifications, skills and experience.',
    ],
    [
      'Candidate Scoring, Ranking & Shortlisting',
      'Manual candidate ranking and shortlisting, often in spreadsheets.',
      'A **0–100 candidate match score** ranks applicants for faster shortlisting.',
    ],
    [
      'Evaluation Consistency',
      'Evaluations can vary between recruiters and review methods.',
      'Every candidate is assessed against the same job criteria.',
    ],
    [
      'Interview Preparation',
      'Recruiters spend extra time writing interview questions for each candidate.',
      '**5 role-specific interview questions** for every screened candidate.',
    ],
    [
      'Human Role in Hiring',
      'Recruiters evaluate applicants, shortlist them and make the final hiring decision.',
      'Recruiters review HireScop’s scores and reports, then make every hiring decision.',
    ],
  ],
};

// Each item has a `rating` from 0 to 5 in steps of 0.5; the stars on the card are drawn from it.
// Customer reviews, taken from the "Reviews" section of the home-page document. Add `image: '/path.jpg'`
// to an item to show a face photo; without one the card shows the person's initials.
export const REVIEWS = {
  h2: 'Satisfied Recruiters With HireScop AI Recruitment Platform',
  body: 'Trusted by recruitment agencies, staffing agencies, and enterprise HR teams',
  items: [
    { quote: 'Previously, our screening process could be quite lengthy. Now we can upload CVs and utilize HireScop’s AI recruitment platform to analyze and rank candidates, alongside displaying an easy to understand 0-100 match score. This has significantly sped up our shortlisting.', rating: 5, name: 'Rohit Menon', role: 'Head of Talent Acquisition', company: 'HR Team' },
    { quote: 'I require a method to analyze and assess candidates. HireScop uses AI to analyze a candidate’s resume and identify suitable skills. It then produces a prioritized shortlist for me. This is all done automatically.', rating: 4, name: 'Sana Qureshi', role: 'Founder', company: 'Recruitment Agency' },
    { quote: 'We can use the candidate match score to easily determine which candidates best suit a role. We can analyze a person’s summary and decide who moves forward. This also helps us to maintain consistency in our recruitment process.', rating: 3.5, name: 'Daniel Carter', role: 'Recruitment Manager', company: 'Staffing Team' },
    { quote: 'Previously, we would handle all processes in spreadsheets. Now we use HireScop’s AI recruitment software to shortlist, rank and analyze candidates in one place. It reduces our hiring time.', rating: 4, name: 'Meera Iyer', role: 'HR Business Partner', company: 'Enterprise HR Team' },
    { quote: 'As our HR team is small, we greatly benefited from using AI hiring technology. HireScop allows us to analyze, and shortlist candidates based on their credentials, without increasing our workload.', rating: 3, name: 'Aditya Rao', role: 'Co-Founder', company: 'Startup Team' },
    { quote: 'I was fearful that good candidates may be missed by the AI, it has highlighted areas of experience which we may not have considered. We continue to take the final recruitment decision.', rating: 2.5, name: 'Laura Bennett', role: 'Talent Acquisition Lead', company: 'Talent Acquisition Team' },
  ],
};

export const FAQS = [
  {
    q: '1. What is AI recruitment software, and how does it work?',
    a: 'AI recruitment software uses artificial intelligence to support different stages of the hiring process. It can analyze data, analyze a candidates’ skills and experience against a role specification, and then even analyze and order applicants. HireScop, an AI-powered hiring platform, analyzes candidates and allocates an individual score (between 0 and 100) to each one and provides a rankwise list with candidate summaries. The recruiter can then review the information and decide on suitable appointments.',
  },
  {
    q: '2. What is an AI hiring platform?',
    a: 'An AI hiring platform is utilized by companies to assist in their recruitment using artificial intelligence. It can analyze, match, and assess candidates for suitable roles. HireScop, an AI-driven hiring platform, analyzes candidates, assesses whether they are suitable for a particular role and assists in making better recruitment decisions.',
  },
  {
    q: '3. How does AI candidate assessment work in HireScop?',
    a: 'HireScop, an AI recruiting platform, analyzes candidates’ skills, experience and qualifications and matches them to your job description. Each candidate is given a score out of 100 which reflects how suitable they are for the role. Candidates can then be easily sorted by their suitability. Summary notes are provided for each candidate for fast analysis. A higher score means an individual is more suitable for a role, so it helps recruiters to identify suitable candidates faster.',
  },
  {
    q: '4. Can AI recruitment software make hiring decisions automatically?',
    a: 'AI recruitment software and other AI tools for talent acquisition can assist with recruitment and analyzing candidates, but people should still make decisions. HireScop analyzes candidates and then highlights a score, position and summary for each. Recruiters continue to make the decisions about which candidates to shortlist and to employ.',
  },
  {
    q: '5. How many candidates can I evaluate at once with HireScop?',
    a: 'Using HireScop, an AI-powered recruiting software, it is possible to analyze 10 to 100 candidates in a single batch. Further batches can be analyzed if required, and need to process them in multiple batches for the same job description. It takes around 1.2 to 1.5 seconds to analyze one person.',
  },
  {
    q: '6. How long does HireScop take to evaluate 100 candidates?',
    a: 'HireScop can analyze 100 applicants in around 5 minutes. It takes approximately 1.2 to 1.5 seconds to analyze an individual. Processing times will depend on both the number of pages and type of documents. So, you can analyze the results using this AI tool for recruiting and decide which candidates to progress.',
  },
  {
    q: '7. Is HireScop an AI ATS?',
    a: 'HireScop is an AI-powered recruiting platform which can analyze, match and assess candidates. It enables a recruiter to assess a candidate using artificial intelligence for recruiting and then decide on who they should employ.',
  },
  {
    q: '8. Is there a free plan or free trial?',
    a: 'Yes. HireScop has a Free plan. You get 10 profile screenings every month, and no card is needed to start. Each profile comes with an Eligibility Score, Executive Summary and 100-Point Evaluation. You can also create 1 job and analyze up to 5 CVs in a single scan. Use it to test HireScop as an AI recruiter on real CVs. When you need more profiles or deeper insights, upgrade to Starter or Growth.',
  },
];

export const FINAL_CTA = {
  h2: 'Start Smart Hiring with HireScop',
  body:
    'Use HireScop’s AI technology to analyze a candidate’s credentials. Discover your strongest candidates without doing it manually. HireScop can generate an individual match score for each candidate and help you build a smarter shortlist in minutes.',
};
