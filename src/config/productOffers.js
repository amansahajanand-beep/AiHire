/* The plans listed as offers in the Product structured data of the Features and Solutions pages. */
const offer = (name, description, price) => ({
  '@type': 'Offer', name, description, price, priceCurrency: 'INR', availability: 'https://schema.org/InStock', url: 'https://hirescop.com/pricing',
});

export const PRODUCT_OFFERS = [
  offer('Free', '10 profile screenings per month. Eligibility Score, Executive Summary and 100-Point Evaluation. No card needed.', '0'),
  offer('Starter', '100 profile screenings per month. Extra profiles at ₹15 each.', '699'),
  offer('Growth', '300 profile screenings per month. 100-Point Evaluation included. Extra profiles at ₹10 each.', '1599'),
  offer('Enterprise', '1,000+ profile screenings per month. Starting price. Cost per profile falls as volume grows.', '6000'),
];
