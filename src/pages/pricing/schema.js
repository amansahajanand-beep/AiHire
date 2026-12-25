// JSON-LD structured data for the Pricing page (/pricing): Product with its four offers, BreadcrumbList and FAQPage.
// Added to <head> as three <script type="application/ld+json"> blocks by Pricing.jsx (and so also in the pre-rendered HTML).

import { PRICING_FAQS } from './content';

const SITE = 'https://hirescop.com';
const PRODUCT_IMAGE = `${SITE}/images/meet-hirescop-ai-recruitment-software.webp`;

// `price` is optional; every offer here carries one (Enterprise's 6000 is the starting price the site owner supplied).
const offer = (name, description, price) => ({
  '@type': 'Offer',
  name,
  description,
  ...(price !== undefined && { price }),
  priceCurrency: 'INR',
  availability: 'https://schema.org/InStock',
});

export const PRODUCT_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: 'HireScop AI Resume Screening',
  description: 'AI resume screening software that parses CVs, scores and ranks candidates against a job description.',
  url: `${SITE}/pricing`,
  image: PRODUCT_IMAGE,
  brand: { '@type': 'Brand', name: 'HireScop' },
  offers: [
    offer('Free', '10 profile screenings per month. Eligibility Score, Executive Summary and 100-Point Evaluation. No card needed.', '0'),
    offer('Starter', '100 profile screenings per month. Extra profiles at ₹15 each.', '699'),
    offer('Growth', '300 profile screenings per month. 100-Point Evaluation and Candidate Strengths included. Extra profiles at ₹10 each.', '1599'),
    offer('Enterprise', '1,000+ profile screenings per month. Starting price. Cost per profile falls as volume grows.', '6000'),
  ],
};

export const BREADCRUMB_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: SITE },
    { '@type': 'ListItem', position: 2, name: 'Pricing', item: `${SITE}/pricing` },
  ],
};

// Built from the same list the visible FAQ section renders, so every question and answer matches the page word for word.
export const FAQ_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: PRICING_FAQS.items.map((f) => ({
    '@type': 'Question',
    name: f.q.replace(/^\d+\.\s*/, ''),
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
};
