import useDocumentMeta from '../../hooks/useDocumentMeta';
import LegalPage from './LegalPage';

const SECTIONS = [
  {
    id: 'introduction',
    title: 'Introduction',
    content: [
      'This Privacy Policy explains how HireScop (“we”, “us”) handles information when you visit our website or use our AI recruitment software.',
      'By using HireScop you acknowledge this policy. If you do not agree with it, please do not use the service. [Add the legal name of the company that operates HireScop.]',
    ],
  },
  {
    id: 'information-we-collect',
    title: 'Information We Collect',
    content: [
      'Depending on how you use HireScop, we may collect the following types of information:',
      {
        list: [
          'Account information, such as your name, email address and login details when you register.',
          'Recruitment content you provide, such as job descriptions and the resumes or candidate details you upload for analysis.',
          'Messages you send us, for example through the contact form.',
          'Usage and device information, such as pages visited, actions in the product and basic technical data from your browser.',
        ],
      },
      '[Review this list against what the product actually collects and add or remove items.]',
    ],
  },
  {
    id: 'how-we-use-information',
    title: 'How We Use Information',
    content: [
      'We may use the information we collect to:',
      {
        list: [
          'provide, operate and maintain the HireScop service, including analysing resumes against job requirements;',
          'create and manage your account;',
          'respond to your questions and requests;',
          'monitor, troubleshoot and improve the service;',
          'send service-related communications.',
        ],
      },
      '[Confirm each purpose, and add any other purposes that apply.]',
    ],
  },
  {
    id: 'data-storage-and-security',
    title: 'Data Storage and Security',
    content: [
      'We aim to use reasonable technical and organisational measures to help protect information from unauthorised access, loss or misuse. No method of storage or transmission is completely secure, so we cannot guarantee absolute security.',
      '[Describe where data is stored and the specific safeguards in place. Only include measures that are actually implemented.]',
    ],
  },
  {
    id: 'information-sharing',
    title: 'Information Sharing',
    content: [
      'We may share information in limited situations, such as:',
      {
        list: [
          'with service providers that help us operate the service, under appropriate obligations;',
          'where required by law, regulation or a valid legal request;',
          'to protect the rights, safety or security of HireScop, our users or others;',
          'as part of a business transfer such as a merger or acquisition.',
        ],
      },
      '[List the actual service providers and any other sharing. State clearly whether information is sold.]',
    ],
  },
  {
    id: 'cookies-and-tracking',
    title: 'Cookies and Tracking',
    content: [
      'We may use cookies and similar technologies to keep you signed in, remember preferences and understand how the service is used.',
      'Most browsers let you control or delete cookies through their settings. Disabling cookies may affect how parts of the service work.',
      '[List the cookies and analytics tools actually used.]',
    ],
  },
  {
    id: 'data-retention',
    title: 'Data Retention',
    content: [
      'We keep information for as long as it is needed to provide the service and for the other purposes in this policy, unless a longer period is required or permitted by law.',
      '[State the actual retention periods and how users can request deletion.]',
    ],
  },
  {
    id: 'user-rights',
    title: 'User Rights',
    content: [
      'Depending on where you live, you may have rights over your personal information, such as the right to access, correct, delete or restrict the use of it, or to object to certain processing.',
      'To make a request, contact us using the details below. We may need to verify your identity before acting on it.',
      '[Confirm which rights apply and the laws the company is subject to.]',
    ],
  },
  {
    id: 'policy-updates',
    title: 'Policy Updates',
    content: [
      'We may update this policy from time to time. When we do, we will change the “Last updated” date at the top of this page. Please review it periodically.',
    ],
  },
  {
    id: 'contact-information',
    title: 'Contact Information',
    content: ['If you have questions about this Privacy Policy or how your information is handled, please get in touch.', { contact: true }],
  },
];

export default function PrivacyPolicy() {
  useDocumentMeta({
    title: 'Privacy Policy | HireScop',
    description: 'Read the HireScop Privacy Policy to understand what information we collect, how it is used and the choices you have.',
    path: '/privacy-policy',
  });
  return (
    <LegalPage
      tag="Legal"
      title="Privacy Policy"
      intro="How HireScop collects, uses and protects information when you use our website and AI recruitment software."
      sections={SECTIONS}
    />
  );
}
