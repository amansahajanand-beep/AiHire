// Pricing page content. Source of truth: "HireScop - Pages Content, Issues - DD.pdf" (text on pages 1-5 and the two
// pricing design images on pages 2 and 3). Nothing here is invented; edit the values here to change the page.

import { PRICING_TITLE } from './seoTitle';

export const PRICING_SEO = {
  title: PRICING_TITLE,
  description:
    'HireScop pricing for AI resume screening. Start free, no card needed. Save with 6 and 12-month plans. Add Advanced Intelligence when needed.',
  path: '/pricing',
};

export const PRICING_HERO = {
  tag: 'HireScop Pricing Plan',
  h1: 'HireScop Pricing: AI Resume Screening Plans for Every Team',
  accent: 'AI Resume Screening',
  body:
    'Choose a HireScop plan that fits your recruitment needs. Whether you are an independent recruiter, a staffing agency or an in-house HR team, HireScop helps you review resumes, compare candidates and prepare shortlists with less manual work.',
};

// Shown as a clearly marked placeholder because the PDF itself says "[GST included / extra, confirm]".
export const PRICE_NOTE_PLACEHOLDER = 'GST included / extra, confirm';

// Core features: true = included, false = not included.
export const CORE_FEATURES = ['Eligibility Score', 'Executive Summary', '100-Point Evaluation', 'Candidate Strengths'];

// What each core feature covers (shown when a feature row is opened). Taken from the pricing design.
export const CORE_FEATURE_DETAILS = [
  ['Recommendation from Job Description', 'AI based Candidates Scoring'],
  ['Growth Patterns', 'Track From Last Job Continuity', 'All Over Experience in Field', 'Responsibilities'],
  ['Technical Skills', 'Experience', 'Education', 'Stability'],
  ['Capability', 'Specialization', 'Skills'],
];

// The PLAN DETAILS rows, in the order of the pricing design. A value is text, `true` (tick) or `null` (dash).
// Rows a plan does not show in the design are simply left out of its `details` list.
export const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: 'Free',
    tagline: 'Try HireScop AI at no cost.',
    cta: { label: 'Get Started', to: '/register' },
    core: [true, true, true, false],
    details: [
      ['Profile screenings per month', '10'],
      ['Extra profiles', null],
      ['Users', '1'],
      ['Create jobs', '1'],
      ['AI Agents', '3'],
      ['CVs analyzed in single scanning', '5'],
      ['Fast resume screening using AI', true],
      ['CV / Resume parsing', true],
      ['Hiring pipeline', true],
      ['Resume format', 'PDF'],
      ['Space storage', '64MB'],
      ['Customer support', null],
      ['Integrations', null],
    ],
    advanced: { price: null, items: [false, false, false, false] },
  },
  {
    id: 'starter',
    name: 'Starter',
    price: '₹699',
    per: '/ month',
    tagline: 'For Individuals & Small Teams',
    cta: { label: 'Get Started', to: '/register', continueTo: '/pricing/starter', requiresAuth: true },
    core: [true, true, true, false],
    details: [
      ['Profile screenings per month', '100'],
      ['Extra profiles', '₹15 each'],
      ['Users', '1'],
      ['Create jobs', '10'],
      ['AI Agents', '3'],
      ['CVs analyzed in single scanning', '10'],
      ['Fast resume screening using AI', true],
      ['CV / Resume parsing', true],
      ['Hiring pipeline', true],
      ['Resume format', 'PDF'],
      ['Space storage', '256 MB'],
      ['Customer support', 'Limited'],
      ['Integrations', null],
    ],
    comingSoon: 'AI Hiring Insights',
    advanced: { price: 'Add for ₹299 / month', items: [true, true, true, true] },
  },
  {
    id: 'growth',
    name: 'Growth',
    price: '₹1,599',
    per: '/ month',
    tagline: 'For Recruiters & Growing Agencies',
    popular: true,
    cta: { label: 'Get Started', to: '/register', continueTo: '/pricing/starter?plan=growth', requiresAuth: true },
    core: [true, true, true, true],
    details: [
      ['Profile screenings per month', '300'],
      ['Extra profiles', '₹10 each'],
      ['Users', '2'],
      ['Create jobs', '20'],
      ['AI Agents', '6'],
      ['CVs analyzed in single scanning', '50'],
      ['Fast resume screening using AI', true],
      ['CV / Resume parsing', true],
      ['Hiring pipeline', true],
      ['Resume format', 'PDF + Docs'],
      ['Space storage', '512 MB'],
      ['Customer support', 'Limited'],
      ['Integrations', 'Gmail, Outlook, LinkedIn'],
    ],
    comingSoon: 'AI Hiring Insights',
    advanced: { price: 'Add for ₹199 / month', items: [true, true, true] },
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    priceLead: 'from',
    price: '1000+',
    per: 'Resumes Screening / month',
    tagline: 'For Volume Hiring Teams',
    cta: { label: 'Talk to Us', to: '/contact-us' },
    core: [true, true, true, false],
    details: [
      ['Profile screenings per month', '1,000+'],
      ['Extra profiles', null],
      ['Users', '5'],
      ['Create jobs', 'Unlimited'],
      ['AI Agents', '6'],
      ['CVs analyzed in single scanning', '100'],
      ['Fast resume screening using AI', true],
      ['CV / Resume parsing', true],
      ['Hiring pipeline', true],
      ['Resume format', 'PDF + Docs'],
      ['Space storage', '1 GB'],
      ['Customer support', true],
      ['Integrations', 'Gmail, Outlook, LinkedIn'],
    ],
    comingSoon: 'AI Hiring Insights',
    advanced: { price: 'Add for ₹499 / month, by volume', items: [true, true, true, true] },
  },
];

export const ADVANCED = {
  title: 'Advanced Intelligence',
  badge: 'PREMIUM',
  // The four add-on features. Plan cards list only the last three (Growth and Enterprise
  // already include 100-Point Evaluation, per FAQ 7).
  items: ['100-Point Evaluation', 'Risk / Gap Flags', 'Career Progression', 'Role-specific Interview Questions'],
  // What each add-on feature covers, in the same order as `items` (an empty list = nothing to expand).
  // 100-Point Evaluation reuses the same list shown under Core features.
  details: [
    ['Technical Skills', 'Experience', 'Education', 'Stability'],
    ['Missing Skills', 'Missing Requirements', 'Missing Experience', 'Weak Areas'],
    ['Candidate Custom Tags (Shortlisted, Rejected) etc.', 'Compare and Rank the Candidates'],
    [],
  ],
};

/** The add-on rows the Pricing page lists for a plan. Candidate Strengths is one of them unless the plan already includes it. */
export function advancedFeaturesFor(plan) {
  const rows = ADVANCED.items.slice(1).map((label, i) => ({ label, details: ADVANCED.details[i + 1] }));
  const strengths = CORE_FEATURES.indexOf('Candidate Strengths');
  return plan.core[strengths] ? rows : [{ label: CORE_FEATURES[strengths], details: CORE_FEATURE_DETAILS[strengths] }, ...rows];
}

export const DURATION = {
  h2: 'Pay for Longer, Save More',
  body: 'Choose your plan length. The longer you pay for, the lower your price per profile.',
  highlight: 'Save up to 20% when you choose 12 Months',
  legend: 'Choose your Plan',
  // Plan Duration choices (only these three). One subscription month is exactly 28 days, so a plan ends months x 28 days after the start date.
  // Prices and discounts are unchanged: 3 months has no discount, 6 months 15%, 12 months 20%.
  defaultOption: '12m',
  options: [
    { id: '3m', label: '3 Months', months: 3, discount: 0 },
    { id: '6m', label: '6 Months', months: 6, discount: 15 },
    { id: '12m', label: '12 Months', months: 12, discount: 20, best: true },
  ],
  // Duration plans exist for Starter and Growth only. `addOn` is the one-month Advanced Intelligence price.
  plans: [
    { id: 'starter', name: 'Starter', monthly: 699, profiles: 100, addOn: 299, extraProfile: 15 },
    { id: 'growth', name: 'Growth', monthly: 1599, profiles: 300, addOn: 199, extraProfile: 10 },
  ],
  note: {
    before: 'Prices in ₹. [',
    placeholder: PRICE_NOTE_PLACEHOLDER,
    after: ']. Extra profiles after your limit: ₹15 each on Starter, ₹10 each on Growth.',
  },
};

export const PRICING_FAQS = {
  h2: 'HireScop Pricing FAQs',
  items: [
    {
      q: '1. Is HireScop free to use?',
      a: 'Yes. The Free plan gives 10 profile screenings a month. It includes Eligibility Score, Executive Summary and 100-Point Evaluation. No card needed. When you need more profiles or deeper insights, upgrade to Starter or Growth.',
    },
    {
      q: '2. How does HireScop pricing work?',
      a: 'Pricing follows the number of profiles you screen each month. Free covers 10, Starter 100, Growth 300 and Enterprise 1,000 or more. Pay monthly, or save with 6 and 12-month plans.',
    },
    {
      q: '3. What counts as a profile?',
      a: 'One CV screened against a job counts as one profile. Your monthly limit resets every month.',
    },
    {
      q: '4. What are extra profiles?',
      a: 'Extra profiles let you screen more CVs after you use your monthly limit. Starter charges ₹15 per extra profile. Growth charges ₹10. The Free plan has no extra profiles, so upgrade to keep screening.',
    },
    {
      q: '5. What happens if I use all my profiles?',
      a: 'Starter and Growth let you add extra profiles at a fixed rate. The Free plan has no extra profiles, so upgrade to keep screening. Need more than 1,000 a month? Choose Enterprise.',
    },
    {
      q: '6. What is Advanced Intelligence?',
      a: 'It is an optional add-on for deeper reports. It adds Candidate Strengths, Risk / Gap Flags, Career Progression and Role-specific Interview Questions. Growth already includes Candidate Strengths. The Free plan does not include the add-on.',
    },
    {
      q: '7. Can I buy Advanced Intelligence for one month only?',
      a: 'Yes. Add it for one month. After that, renew it or continue on your base plan. Every plan already includes 100-Point Evaluation.',
    },
    {
      q: '8. Do longer plans cost less?',
      a: 'Yes. Starter and Growth offer 6 and 12-month plans with a discount. The longer you pay for, the lower your monthly cost.',
    },
    {
      q: '9. Which plan should I choose?',
      a: 'Start Free to test HireScop on 10 profiles. Choose Starter for solo recruiters and small teams. Choose Growth for busy recruiters and agencies. Choose Enterprise for high-volume hiring.',
    },
    {
      q: '10. How do I get Enterprise pricing?',
      a: 'Enterprise starts at 1,000 profiles a month. Your cost per profile falls as volume grows. Contact us with your monthly volume and we will send a quote.',
    },
    {
      q: '11. Does HireScop make hiring decisions?',
      a: 'No. HireScop ranks and summarizes candidates. Your team reviews every result and makes the final hiring decision.',
    },
  ],
};
