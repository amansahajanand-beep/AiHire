const PHONE_COUNTRY_DATA = [
  ['India', '+91'],
  ['United States', '+1'],
  ['United Kingdom', '+44'],
  ['Australia', '+61'],
  ['Germany', '+49'],
  ['France', '+33'],
  ['Singapore', '+65'],
  ['New Zealand', '+64'],
  ['United Arab Emirates', '+971'],
  ['Saudi Arabia', '+966'],
  ['Pakistan', '+92'],
  ['Bangladesh', '+880'],
  ['Nepal', '+977'],
  ['Sri Lanka', '+94'],
  ['Japan', '+81'],
  ['China', '+86'],
  ['South Korea', '+82'],
  ['Brazil', '+55'],
  ['Mexico', '+52'],
  ['Malaysia', '+60'],
  ['Philippines', '+63'],
  ['South Africa', '+27'],
  ['Ireland', '+353'],
  ['Italy', '+39'],
  ['Spain', '+34'],
  ['Netherlands', '+31'],
  ['Switzerland', '+41'],
  ['Sweden', '+46'],
  ['Nigeria', '+234'],
  ['Egypt', '+20'],
  ['Turkey', '+90'],
  ['Russia', '+7'],
  ['Ukraine', '+380'],
  ['Argentina', '+54'],
  ['Thailand', '+66'],
  ['Indonesia', '+62'],
  ['Kenya', '+254'],
  ['Hong Kong', '+852'],
  ['Vietnam', '+84'],
  ['Poland', '+48'],
  ['Belgium', '+32'],
  ['Portugal', '+351'],
  ['Israel', '+972'],
  ['Qatar', '+974'],
  ['Oman', '+968'],
  ['Kuwait', '+965'],
  ['Greece', '+30'],
  ['Norway', '+47'],
  ['Denmark', '+45'],
  ['Finland', '+358'],
  ['Austria', '+43'],
  ['Colombia', '+57'],
  ['Chile', '+56'],
  ['Peru', '+51'],
  ['Morocco', '+212'],
];

export const PHONE_COUNTRIES = PHONE_COUNTRY_DATA.map(([name, code]) => ({ name, code }));

export const DEFAULT_PHONE_COUNTRY_CODE = '+91';

export function phoneToE164(countryCode, nationalNumber) {
  const digits = String(nationalNumber || '').replace(/\D/g, '');
  return digits ? `${countryCode}${digits}` : '';
}

export function normalizeStoredPhone(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (/^\d{10}$/.test(raw)) return `${DEFAULT_PHONE_COUNTRY_CODE}${raw}`;
  if (/^\+\d{7,15}$/.test(raw)) return raw;
  return raw;
}

export function parsePhoneForForm(value) {
  const raw = String(value || '').trim();
  if (!raw) return { countryCode: DEFAULT_PHONE_COUNTRY_CODE, nationalNumber: '' };
  if (/^\d{10}$/.test(raw)) return { countryCode: DEFAULT_PHONE_COUNTRY_CODE, nationalNumber: raw };

  const digits = raw.replace(/\D/g, '');
  const match = [...PHONE_COUNTRIES]
    .sort((a, b) => b.code.length - a.code.length)
    .find((country) => raw.startsWith('+') && digits.startsWith(country.code.slice(1)));
  if (match) return { countryCode: match.code, nationalNumber: digits.slice(match.code.length - 1) };
  return { countryCode: DEFAULT_PHONE_COUNTRY_CODE, nationalNumber: digits.slice(0, 15) };
}

export function phoneNumberError(countryCode, nationalNumber) {
  const digits = String(nationalNumber || '').replace(/\D/g, '');
  if (!digits) return '';
  const country = PHONE_COUNTRIES.find((item) => item.code === countryCode);
  if (!country) return 'Select a supported country calling code.';
  if (digits.length !== 10) return `Enter exactly 10 digits for ${country.name}.`;
  return '';
}
