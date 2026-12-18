import LegalPage from './LegalPage';
import { PRIVACY, TERMS } from './content';

// Own file so the policy text is only downloaded on this page (see lazyPages.js).
export default function PrivacyPage() {
  return <LegalPage doc={PRIVACY} other={TERMS} noSchema noKeywords nofollowMail />;
}
