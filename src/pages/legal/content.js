import { PRIVACY_PATH, PRIVACY_TITLE, TERMS_PATH, TERMS_TITLE } from './titles';
// Text of the Privacy Policy and Terms & Conditions pages.
// DRAFT: written from how the product actually works, but it is not legal advice - have it reviewed by your
// lawyer before relying on it. Update CONTACT_EMAIL / LEGAL_UPDATED below when anything changes.

export const CONTACT_EMAIL = 'support@hirescop.com';
export const LEGAL_UPDATED = 'December 2, 2026';

/* A section body is a list of blocks: a string is a paragraph, { list: [...] } is a bullet list. */

export const PRIVACY = {
  path: PRIVACY_PATH,
  // Share image for this page: the HireScop header logo (380 x 132 WebP in /public).
  shareImage: { url: 'https://hirescop.com/assets/logo.webp', type: 'image/webp', width: '400', height: '122', alt: 'HireScop logo' },
  title: 'Privacy Policy',
  metaTitle: PRIVACY_TITLE,
  metaDescription:
    'How HireScop collects, uses, stores and protects personal data, including resumes and candidate information processed by our AI recruitment software.',
  intro:
    'HireScop provides AI recruitment software that helps hiring teams screen resumes, score candidates against a job, and shortlist people. This policy explains what personal data we handle, why, who we share it with, and the choices you have.',
  sections: [
    {
      id: 'who-we-are',
      title: '1. Who we are and our role',
      body: [
        'In this policy, "HireScop", "we", "us" and "our" mean the operator of the HireScop website and application at hirescop.com.',
        'We act in two roles. For the account data of people who sign up to HireScop (recruiters and their teammates), we are the controller. For the resumes and candidate information that our customers upload, the customer decides why and how that data is used and we process it on their behalf as a processor. If you are a candidate and want to exercise your rights over data in a customer\'s account, please contact that employer or agency first; we will help them respond.',
      ],
    },
    {
      id: 'data-we-collect',
      title: '2. Information we collect',
      body: [
        { list: [
          'Account information: your name, work email address, company name (if provided) and a password, which we store only as a salted hash.',
          'Job information: job titles, descriptions, required skills, qualifications, locations and other details you enter when creating a job.',
          'Candidate and resume data you upload: the resume file (PDF or Word) and the information in it, such as name, email, phone number, location, work history, education and skills.',
          'Results we generate: parsed resume fields, match scores, summaries, strengths, risk notes and suggested interview questions, plus your own notes and decisions (for example shortlisted or rejected).',
          'Activity history: records of screening, shortlisting and rejection actions, with the time and the team member who performed them.',
          'Technical data: basic server logs (such as IP address, browser type and request time) and the sign-in token we store in your browser so you stay logged in.',
          'Messages you send us, for example when you email support.',
        ] },
        'We do not use advertising cookies or third-party tracking pixels on our website.',
      ],
    },
    {
      id: 'how-we-use',
      title: '3. How we use information',
      body: [
        { list: [
          'To provide the service: store job postings, read uploaded resumes, compare them with job requirements, produce scores and summaries, and show ranked results.',
          'To run your account: sign you in, manage your team and roles, send password-reset emails and service notices.',
          'To keep the service safe and reliable: prevent abuse, debug problems, and monitor performance.',
          'To improve the product, using aggregated or de-identified information where possible.',
          'To meet legal obligations and enforce our Terms & Conditions.',
        ] },
        'We do not sell personal data. We do not use customer resumes or candidate data to train our own or third-party AI models for purposes unrelated to your account.',
      ],
    },
    {
      id: 'ai-processing',
      title: '4. AI processing and human review',
      body: [
        'To analyse resumes we send resume text or files, and job requirements, to an AI service provider (currently Google\'s Gemini API) to extract structured information, create numerical representations (embeddings) used for similarity matching, and draft the written summary. Scores are produced by comparing a candidate\'s information with the requirements of the job.',
        'HireScop supports hiring decisions; it does not make them. Scores and summaries can be wrong or incomplete, and every shortlist should be reviewed by a person. Employers are responsible for making fair, lawful hiring decisions.',
      ],
    },
    {
      id: 'sharing',
      title: '5. Who we share data with',
      body: [
        'We share personal data only with service providers that help us run HireScop, under contracts that limit their use of it:',
        { list: [
          'Cloud hosting, database and file storage (including Supabase) to store accounts, jobs, resumes and results.',
          'AI service providers (currently Google) to analyse resumes as described above.',
          'Message-queue and infrastructure providers (such as Upstash) to process resumes reliably in the background.',
          'Email delivery providers to send password-reset and service emails.',
        ] },
        'We may also disclose information if required by law, to protect rights and safety, or in connection with a merger, acquisition or sale of assets (in which case we will notify you). Within a customer account, data is visible to the team members that customer has invited.',
      ],
    },
    {
      id: 'retention',
      title: '6. How long we keep data',
      body: [
        'We keep account, job and candidate data for as long as the account is active, so that you can use the service. When you delete a job or candidate, or close your account, we delete the related data from our active systems, and from backups within a reasonable period. We may keep limited records where the law requires it or to resolve disputes.',
        'Customers control how long they keep candidate data and should delete resumes they no longer need, in line with their own retention rules and applicable law.',
      ],
    },
    {
      id: 'security',
      title: '7. Security',
      body: [
        'We use industry-standard safeguards, including encrypted connections (HTTPS), hashed passwords, access controls tied to roles, and separation of each customer\'s data. No system is completely secure, so please use a strong, unique password and tell us straight away if you suspect unauthorised access.',
      ],
    },
    {
      id: 'transfers',
      title: '8. International transfers',
      body: [
        'Our providers may process data in countries other than your own. Where required, we rely on appropriate safeguards such as contractual protections for these transfers.',
      ],
    },
    {
      id: 'your-rights',
      title: '9. Your rights and choices',
      body: [
        'Depending on where you live, you may have the right to access, correct, delete, restrict or object to the processing of your personal data, to receive a copy of it, and to withdraw consent. Account holders can update or delete much of their data in the app. For anything else, or to make a request about data you believe is in HireScop, email us at the address below. We may need to verify your identity, and for candidate data we may direct you to the employer that uploaded it.',
        'If you are unhappy with how we handle your data you can also complain to your local data-protection authority.',
      ],
    },
    {
      id: 'cookies',
      title: '10. Cookies and local storage',
      body: [
        'We use your browser\'s local storage to keep you signed in. This is essential for the service to work and is cleared when you sign out. We do not use cookies for advertising or cross-site tracking. Our pages load fonts from Google Fonts, which means your browser contacts Google when a page loads.',
      ],
    },
    {
      id: 'children',
      title: '11. Children',
      body: ['HireScop is a business tool intended for people aged 18 and over. We do not knowingly collect personal data from children.'],
    },
    {
      id: 'changes',
      title: '12. Changes to this policy',
      body: ['We may update this policy from time to time. We will change the "Last updated" date and, for significant changes, notify account holders by email or in the app.'],
    },
    {
      id: 'contact',
      title: '13. Contact us',
      body: [`Questions or requests about privacy? Email us at ${CONTACT_EMAIL}.`],
    },
  ],
};

export const TERMS = {
  path: TERMS_PATH,
  // Share image for this page: the HireScop header logo (380 x 132 WebP in /public).
  shareImage: { url: 'https://hirescop.com/assets/logo.webp', type: 'image/webp', width: '400', height: '122', alt: 'HireScop logo' },
  title: 'Terms & Conditions',
  metaTitle: TERMS_TITLE,
  metaDescription:
    'The terms that apply when you use HireScop, the AI recruitment software for screening resumes, ranking candidates and shortlisting.',
  intro:
    'These Terms & Conditions ("Terms") are an agreement between you and HireScop. Please read them carefully. By creating an account or using HireScop you agree to them.',
  sections: [
    {
      id: 'acceptance',
      title: '1. Accepting these Terms',
      body: [
        'If you use HireScop on behalf of a company or other organisation, you confirm that you are allowed to bind it to these Terms, and "you" includes that organisation. If you do not agree, do not use the service. Our Privacy Policy explains how we handle personal data and forms part of these Terms.',
      ],
    },
    {
      id: 'service',
      title: '2. The service',
      body: [
        'HireScop is AI recruitment software that lets you create jobs, upload resumes, receive match scores, summaries and interview questions, and track shortlisting decisions with your team. We may improve, change or discontinue features from time to time, and some features (marked "coming soon") may not yet be available.',
      ],
    },
    {
      id: 'accounts',
      title: '3. Accounts and security',
      body: [
        { list: [
          'You must give accurate information and keep it up to date.',
          'You are responsible for activity under your account and for keeping your password confidential.',
          'You decide which teammates you invite and what role they have. Tell us promptly if you suspect unauthorised use.',
          'You must be at least 18 years old to use HireScop.',
        ] },
      ],
    },
    {
      id: 'acceptable-use',
      title: '4. Acceptable use',
      body: [
        'You agree not to:',
        { list: [
          'use HireScop in a way that is unlawful, discriminatory or breaches anyone\'s rights, including employment, equality and data-protection laws;',
          'upload content you have no right to use, or malware or other harmful material;',
          'try to access other customers\' data, probe or disrupt the service, or bypass security or usage limits;',
          'reverse engineer, copy, resell or provide the service to others except as we permit;',
          'use the output to build a competing product, or scrape the service.',
        ] },
      ],
    },
    {
      id: 'your-content',
      title: '5. Your content and candidate data',
      body: [
        'You keep ownership of the jobs, resumes and other content you upload ("Customer Content"). You give us a licence to host, process and display it only as needed to provide and secure the service for you, including sending it to the AI and infrastructure providers described in our Privacy Policy.',
        'You are responsible for Customer Content. In particular you confirm that you have a lawful basis, and have given any notices or obtained any consents required, to collect candidate resumes and have them processed by HireScop, and that you will keep candidate data only as long as you need it.',
      ],
    },
    {
      id: 'ai-output',
      title: '6. AI-generated results',
      body: [
        'Scores, rankings, summaries, risk notes and interview questions are generated automatically and may be inaccurate, incomplete or reflect limits in the source documents. They are decision support only. You are responsible for reviewing them, for verifying important facts, and for every hiring decision. Do not rely on HireScop as the sole basis for rejecting or hiring anyone, and do not use it in a way that results in unlawful discrimination.',
      ],
    },
    {
      id: 'plans-and-fees',
      title: '7. Plans and fees',
      body: [
        'Some parts of HireScop may be free and others paid. If you buy a paid plan, the price, billing period and limits shown at purchase apply, fees are due in advance unless stated otherwise, and taxes are extra. We will give notice before changing prices for an existing subscription. Usage limits (for example the number of resumes per upload) may apply to any plan.',
      ],
    },
    {
      id: 'our-property',
      title: '8. Our intellectual property',
      body: [
        'HireScop, its software, design, text, graphics and brand are owned by us or our licensors and protected by law. We give you a limited, non-exclusive, non-transferable right to use the service for your internal recruitment while these Terms apply. You may send us feedback, and we may use it without obligation to you.',
      ],
    },
    {
      id: 'availability',
      title: '9. Availability and support',
      body: [
        'We aim to keep HireScop available but do not promise uninterrupted or error-free service. We may suspend the service for maintenance, security or reasons outside our control. We will try to give notice of planned downtime.',
      ],
    },
    {
      id: 'termination',
      title: '10. Suspension and termination',
      body: [
        'You can stop using HireScop and close your account at any time. We may suspend or end your access if you breach these Terms, put the service or other users at risk, or if the law requires. After termination your right to use the service ends and we will delete your data as described in the Privacy Policy. Sections that by their nature should survive (such as ownership, disclaimers and liability) will continue to apply.',
      ],
    },
    {
      id: 'disclaimers',
      title: '11. Disclaimers',
      body: [
        'HireScop is provided "as is" and "as available". To the fullest extent permitted by law, we disclaim all warranties, express or implied, including merchantability, fitness for a particular purpose, accuracy of AI output and non-infringement.',
      ],
    },
    {
      id: 'liability',
      title: '12. Limitation of liability',
      body: [
        'To the fullest extent permitted by law, HireScop will not be liable for any indirect, incidental, special, consequential or punitive damages, or for loss of profits, revenue, data or goodwill, arising from your use of the service, including hiring decisions made using its output. Our total liability for any claim relating to the service is limited to the amount you paid us for the service in the 12 months before the claim (or, if you have paid nothing, a nominal amount). Nothing in these Terms limits liability that cannot be limited by law.',
      ],
    },
    {
      id: 'indemnity',
      title: '13. Indemnity',
      body: [
        'You will defend and compensate us against claims, losses and costs arising from Customer Content, your breach of these Terms or applicable law, or your hiring decisions, except to the extent caused by our own breach.',
      ],
    },
    {
      id: 'changes',
      title: '14. Changes to these Terms',
      body: [
        'We may update these Terms. We will change the "Last updated" date and, for material changes, give account holders reasonable notice. If you keep using HireScop after the changes take effect, you accept the updated Terms.',
      ],
    },
    {
      id: 'law',
      title: '15. Governing law and disputes',
      body: [
        'These Terms are governed by the laws that apply where HireScop is established, without regard to conflict-of-law rules. We will first try to resolve any dispute informally; if that fails, the courts of that jurisdiction have exclusive authority, unless the law of your country gives you mandatory rights to use another forum.',
      ],
    },
    {
      id: 'contact',
      title: '16. Contact us',
      body: [`Questions about these Terms? Email us at ${CONTACT_EMAIL}.`],
    },
  ],
};
