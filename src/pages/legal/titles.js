// Paths and tab titles of the two legal pages. Kept apart from content.js (the long policy text) so the code that only needs the
// titles (routeTitles.js, loaded on every page) does not pull the whole text into the first download. content.js uses these too.
export const PRIVACY_PATH = '/privacy-policy';
export const PRIVACY_TITLE = 'Privacy Policy | HireScop';
export const TERMS_PATH = '/terms-and-conditions';
export const TERMS_TITLE = 'Terms & Conditions | HireScop';
