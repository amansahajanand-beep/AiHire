import LegalPage from './LegalPage';
import { PRIVACY, TERMS } from './content';

// Own file so the terms text is only downloaded on this page (see lazyPages.js).
export default function TermsPage() {
  return <LegalPage doc={TERMS} other={PRIVACY} noSchema noKeywords nofollowMail />;
}
