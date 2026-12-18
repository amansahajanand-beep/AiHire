import { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Send } from 'lucide-react';
import { ROUTE_TITLES } from '../../config/routeTitles';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import useWithoutHeadTags from '../../hooks/useWithoutHeadTags';
import { CONTACT_ENDPOINT } from '../../config/site';
import { CARD, PRIMARY_BG, PRIMARY_BTN, PageHero, WRAP } from './ui';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LIMITS = { name: 80, subject: 120, message: 2000 };

function validate(v) {
  const e = {};
  if (!v.name.trim()) e.name = 'Please enter your name.';
  else if (v.name.trim().length < 2) e.name = 'Your name looks too short.';
  if (!v.email.trim()) e.email = 'Please enter your email address.';
  else if (!EMAIL_RE.test(v.email.trim())) e.email = 'Please enter a valid email address.';
  if (!v.subject.trim()) e.subject = 'Please enter a subject.';
  if (!v.message.trim()) e.message = 'Please write a message.';
  else if (v.message.trim().length < 10) e.message = 'Please write at least 10 characters.';
  return e;
}

const FIELD =
  'mt-1.5 w-full rounded-xl border bg-white px-3.5 text-[13.5px] text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400';

function Field({ id, label, error, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className="block text-[12.5px] font-semibold text-slate-800">{label}</label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 flex items-center gap-1.5 text-[12px] text-rose-600">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden /> {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-[11.5px] text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

const EMPTY = { name: '', email: '', subject: '', message: '' };

// FastAPI answers { detail: '…' } (a list for field validation errors); show its message only when it is a plain string.
async function errorMessage(res) {
  const fallback = 'Something went wrong and your message was not sent. Please try again.';
  try {
    const data = await res.json();
    if (typeof data?.detail === 'string') return data.detail;
    if (res.status === 422) return 'Please check your details and try again.';
  } catch { /* no JSON body */ }
  return fallback;
}

export default function ContactUs() {
  useDocumentMeta({
    title: ROUTE_TITLES['/contact-us'],
    description: 'Contact HireScop for questions about AI recruitment software, plans, or a product demo. Send us a message and our team will get back to you soon.',
    path: '/contact-us',
  });
  useWithoutHeadTags('script[type="application/ld+json"]');
  useWithoutHeadTags('meta[name="keywords"]');
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ type: 'idle', message: '' });
  const sending = status.type === 'sending';
  const inFlight = useRef(false); // blocks a second submit in the same tick, before the disabled button has rendered
  const honeypot = useRef(null);

  const set = (key) => (ev) => {
    const value = ev.target.value;
    setValues((cur) => ({ ...cur, [key]: value }));
    if (errors[key]) setErrors((cur) => ({ ...cur, [key]: undefined }));
  };

  const onSubmit = async (ev) => {
    ev.preventDefault();
    if (inFlight.current) return;
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length) {
      setStatus({ type: 'idle', message: '' });
      document.getElementById(Object.keys(found)[0])?.focus();
      return;
    }
    inFlight.current = true;
    setStatus({ type: 'sending', message: '' });
    try {
      const res = await fetch(CONTACT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: values.name.trim(),
          email: values.email.trim(),
          subject: values.subject.trim(),
          message: values.message.trim(),
          website: honeypot.current?.value || '',
        }),
      });
      if (!res.ok) {
        setStatus({ type: 'error', message: await errorMessage(res) });
        return;
      }
      setValues(EMPTY);
      setStatus({ type: 'success', message: 'Thank you. Your message has been sent and we will get back to you soon.' });
    } catch {
      setStatus({ type: 'error', message: 'Something went wrong and your message was not sent. Please check your connection and try again.' });
    } finally {
      inFlight.current = false;
    }
  };

  const border = (key) => (errors[key] ? 'border-rose-400 focus:ring-rose-100 focus:border-rose-400' : 'border-slate-200');
  const aria = (key) => ({ 'aria-invalid': Boolean(errors[key]), 'aria-describedby': errors[key] ? `${key}-error` : undefined });

  return (
    <div className="min-w-0 max-w-full pb-4 overflow-x-clip">
      <PageHero
        tag="Contact Us"
        title="We’d Love to Hear From You"
        accent="Hear From You"
        body="Have a question about HireScop or AI recruitment software? Send us a message and the team will get back to you."
      />

      <section className={`${WRAP} mt-8 sm:mt-10`}>
        <div className="mx-auto max-w-[720px]">
          <div className={`${CARD} p-5 sm:p-8`}>
            <h2 className="text-[20px] sm:text-[22px] font-bold tracking-[-0.02em] text-slate-900">Send us a message</h2>
            <p className="mt-1.5 text-[12.5px] text-slate-700">All fields are required.</p>

            {status.type === 'success' && (
              <div role="status" className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden /> {status.message}
              </div>
            )}
            {status.type === 'error' && (
              <div role="alert" className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden /> {status.message}
              </div>
            )}

            <form onSubmit={onSubmit} noValidate className="relative mt-6 space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="name" label="Name" error={errors.name}>
                  <input id="name" name="name" type="text" autoComplete="name" maxLength={LIMITS.name} value={values.name} onChange={set('name')} placeholder="Your full name" className={`${FIELD} h-11 ${border('name')}`} {...aria('name')} />
                </Field>
                <Field id="email" label="Email" error={errors.email}>
                  <input id="email" name="email" type="email" autoComplete="email" value={values.email} onChange={set('email')} placeholder="you@company.com" className={`${FIELD} h-11 ${border('email')}`} {...aria('email')} />
                </Field>
              </div>
              <Field id="subject" label="Subject" error={errors.subject}>
                <input id="subject" name="subject" type="text" maxLength={LIMITS.subject} value={values.subject} onChange={set('subject')} placeholder="How can we help?" className={`${FIELD} h-11 ${border('subject')}`} {...aria('subject')} />
              </Field>
              <Field id="message" label="Message" error={errors.message} hint={`${values.message.length}/${LIMITS.message}`}>
                <textarea id="message" name="message" rows={6} maxLength={LIMITS.message} value={values.message} onChange={set('message')} placeholder="Tell us a little about your question…" className={`${FIELD} py-3 resize-y min-h-[140px] ${border('message')}`} {...aria('message')} />
              </Field>
              {/* Honeypot: hidden from people and screen readers; bots fill it, and the server then drops the message. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label htmlFor="website">Website</label>
                <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" ref={honeypot} />
              </div>
              <button type="submit" disabled={sending} className={`${PRIMARY_BTN} w-full sm:w-auto disabled:opacity-70 disabled:cursor-not-allowed`} style={PRIMARY_BG}>
                {sending ? 'Sending…' : <>Send Message <Send className="w-3.5 h-3.5" aria-hidden /></>}
              </button>
            </form>
          </div>

        </div>
      </section>
    </div>
  );
}
