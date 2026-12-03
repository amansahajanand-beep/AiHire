import useDocumentMeta from '../../hooks/useDocumentMeta';
import LegalPage from './LegalPage';

const SECTIONS = [
  {
    id: 'introduction',
    title: 'Introduction',
    content: [
      'These Terms & Conditions (“Terms”) govern your access to and use of the HireScop website and AI recruitment software (the “Service”).',
      '[Add the legal name of the company that operates HireScop.]',
    ],
  },
  {
    id: 'acceptance-of-terms',
    title: 'Acceptance of Terms',
    content: [
      'By accessing or using the Service you agree to be bound by these Terms. If you are using the Service on behalf of an organisation, you confirm that you have the authority to accept these Terms for it.',
      'If you do not agree with these Terms, please do not use the Service.',
    ],
  },
  {
    id: 'account-registration',
    title: 'Account Registration',
    content: [
      'Some features require an account. You agree to provide accurate information, keep your login details confidential and tell us promptly if you believe your account has been accessed without permission.',
      'You are responsible for activity that takes place under your account.',
    ],
  },
  {
    id: 'use-of-hirescop',
    title: 'Use of HireScop',
    content: [
      'You may use the Service only for lawful recruitment and hiring purposes and in line with these Terms. You agree not to:',
      {
        list: [
          'use the Service in a way that breaks any applicable law or the rights of others;',
          'upload content you do not have the right to use;',
          'attempt to disrupt, reverse engineer or gain unauthorised access to the Service;',
          'misuse the Service to discriminate unlawfully against any person.',
        ],
      },
    ],
  },
  {
    id: 'ai-generated-assessments',
    title: 'AI-Generated Assessments and Results',
    content: [
      'HireScop uses artificial intelligence to analyse candidates and produce scores, rankings and summaries. These outputs are provided to support your decision-making. They may contain errors or omissions and are not a guarantee of a candidate’s suitability or performance.',
      'HireScop does not make hiring decisions. You remain responsible for reviewing the results and for every decision you make about a candidate.',
    ],
  },
  {
    id: 'user-responsibilities',
    title: 'User Responsibilities',
    content: [
      'You are responsible for the content you upload and for having any permissions or lawful basis needed to process candidate information. You are also responsible for complying with the employment, equal-opportunity and data protection laws that apply to your hiring.',
      '[Review these responsibilities with legal counsel for the jurisdictions you operate in.]',
    ],
  },
  {
    id: 'intellectual-property',
    title: 'Intellectual Property',
    content: [
      'The Service, including its software, design and branding, is owned by HireScop or its licensors and is protected by intellectual property laws. These Terms do not transfer any ownership to you.',
      'You keep ownership of the content you upload. You grant us the permission needed to process that content in order to provide the Service.',
    ],
  },
  {
    id: 'service-availability',
    title: 'Service Availability',
    content: [
      'We aim to keep the Service available but do not promise it will be uninterrupted or error-free. We may modify, suspend or discontinue features, for example for maintenance or improvements.',
    ],
  },
  {
    id: 'limitation-of-liability',
    title: 'Limitation of Liability',
    content: [
      'To the extent permitted by law, HireScop is not liable for indirect, incidental or consequential losses arising from your use of the Service, including decisions made using AI-generated results. The Service is provided “as is” and “as available”.',
      '[Have this section reviewed by legal counsel. The enforceable limits depend on the applicable law.]',
    ],
  },
  {
    id: 'changes-to-terms',
    title: 'Changes to Terms',
    content: [
      'We may update these Terms from time to time. When we do, we will change the “Last updated” date at the top of this page. Continuing to use the Service after changes take effect means you accept the updated Terms.',
    ],
  },
  {
    id: 'contact-information',
    title: 'Contact Information',
    content: ['If you have questions about these Terms, please get in touch.', { contact: true }],
  },
];

export default function TermsAndConditions() {
  useDocumentMeta({
    title: 'Terms & Conditions | HireScop',
    description: 'Read the HireScop Terms & Conditions covering account use, AI-generated assessments, responsibilities and more.',
    path: '/terms-and-conditions',
  });
  return (
    <LegalPage
      tag="Legal"
      title="Terms & Conditions"
      intro="The terms that apply when you use the HireScop website and AI recruitment software."
      sections={SECTIONS}
    />
  );
}
