import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CircleUser, ShieldCheck, Mail, Check, Copy, Settings } from 'lucide-react';
import { getStoredUser } from '../../api/config';
import { fetchMe, updateProfile } from '../../api/auth';
import { getInitials } from '../../utils/helpers';
import PhoneNumberInput from '../../components/ui/PhoneNumberInput';
import { DEFAULT_PHONE_COUNTRY_CODE, normalizeStoredPhone, parsePhoneForForm, phoneNumberError, phoneToE164 } from '../../utils/phoneNumber';
import { PageHeader } from '../../components/admin/adminUi';

// Same structure as the app's Settings page (src/pages/Settings.jsx): a section menu on the left, panels with label/value rows on the right.
const NAV = [
  { id: 'profile', label: 'Profile Settings', hint: 'Name, email, phone', icon: CircleUser, group: 'ACCOUNT' },
  { id: 'access', label: 'Admin access', hint: 'Who can open this panel', icon: ShieldCheck, group: 'ADMIN' },
];

const panelClass = 'rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(18,18,28,0.04)] overflow-hidden';
const lockedClass = 'disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed';
const editLink = 'tap-target text-meta font-semibold text-indigo-600 hover:text-indigo-700 shrink-0';
const inputClass = 'w-full h-10 px-3 text-ui text-slate-900 placeholder:text-slate-500 border border-slate-200 rounded-xl bg-white shadow-[0_1px_2px_rgba(18,18,28,0.03)] focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400';
const outlineBtn = 'btn-3d btn-secondary-3d inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-xl border border-slate-200 bg-white text-ui font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60';
const primaryBtn = 'btn-3d btn-primary-3d inline-flex items-center justify-center h-9 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-ui font-semibold';

function Panel({ title, subtitle, children, footer }) {
  return (
    <section className={panelClass}>
      <div className="border-b border-slate-100 px-6 py-5">
        <h2 className="card-title">{title}</h2>
        {subtitle && <p className="mt-1 text-meta text-slate-500">{subtitle}</p>}
      </div>
      {children}
      {footer}
    </section>
  );
}

function Row({ label, hint, children }) {
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-2 border-b border-slate-100 px-6 py-4 last:border-b-0 sm:grid-cols-[210px_minmax(0,1fr)] sm:items-center">
      <div>
        <p className="field-label">{label}</p>
        {hint && <p className="mt-0.5 text-meta text-slate-500">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const COMMANDS = ['python scripts/make_super_admin.py person@example.com', 'python scripts/make_super_admin.py person@example.com --revoke', 'python scripts/make_super_admin.py --list'].join('\n');

const RULES = [
  'Only accounts flagged as Super Admin in the database can open this panel. Signing up never grants it.',
  'Access is checked on the server for every request, so a regular user cannot read admin data even by calling the API directly.',
  'Account data is read-only here, except for recording an Enterprise invoice on a user\'s page. You can also write blog posts and edit your own profile.',
];

function ProfileSection() {
  const stored = getStoredUser();
  const initialPhone = parsePhoneForForm(stored?.phone);
  const [account, setAccount] = useState(stored);
  const [name, setName] = useState(stored?.name || '');
  const [phone, setPhone] = useState(initialPhone.nationalNumber);
  const [phoneCountryCode, setPhoneCountryCode] = useState(initialPhone.countryCode || DEFAULT_PHONE_COUNTRY_CODE);
  const [company, setCompany] = useState(stored?.company || '');
  const [editingName, setEditingName] = useState(false);
  const [editingPhone, setEditingPhone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchMe().then((u) => {
      const savedProfilePhone = parsePhoneForForm(u.phone);
      setAccount(u); setName(u.name || ''); setPhone(savedProfilePhone.nationalNumber); setPhoneCountryCode(savedProfilePhone.countryCode); setCompany(u.company || '');
    }).catch(() => {});
  }, []);

  const savedName = account?.name || '';
  const savedPhone = account?.phone || '';
  const savedCompany = account?.company || '';
  const phoneEditable = !savedPhone || editingPhone;
  const nameChanged = editingName && name.trim() !== savedName;
  const phoneValue = phoneToE164(phoneCountryCode, phone);
  const phoneError = phoneNumberError(phoneCountryCode, phone);
  const phoneChanged = phoneEditable && phoneValue !== normalizeStoredPhone(savedPhone);
  const companyChanged = company.trim() !== savedCompany;
  const dirty = nameChanged || phoneChanged || companyChanged;

  const cancel = () => {
    const savedProfilePhone = parsePhoneForForm(savedPhone);
    setName(savedName); setPhone(savedProfilePhone.nationalNumber); setPhoneCountryCode(savedProfilePhone.countryCode); setCompany(savedCompany); setEditingName(false); setEditingPhone(false); setError('');
  };

  const save = async () => {
    setError('');
    if (nameChanged && name.trim().length < 2) { setError('Name must be at least 2 characters'); return; }
    if (phoneChanged && phone.trim() !== '' && phoneError) { setError(phoneError); return; }
    setSaving(true);
    try {
      const payload = {};
      if (nameChanged) payload.name = name.trim();
      if (phoneChanged) payload.phone = phoneValue;
      if (companyChanged) payload.company = company.trim();
      const user = await updateProfile(payload); // PATCH /api/auth/me: only ever the signed-in account's own profile
      const savedProfilePhone = parsePhoneForForm(user.phone);
      setAccount(user); setName(user.name); setPhone(savedProfilePhone.nationalNumber); setPhoneCountryCode(savedProfilePhone.countryCode); setCompany(user.company || '');
      setEditingName(false); setEditingPhone(false);
      setSaved(true); setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err.message || 'Could not save changes');
    } finally {
      setSaving(false);
    }
  };

  const displayName = account?.name || name;
  return (
    <>
      <section className={panelClass}>
        <div className="h-[70px]" style={{ background: 'radial-gradient(rgba(107,71,230,0.14) 1px, transparent 1px) 0 0 / 12px 12px, linear-gradient(180deg, #EEEAFD 0%, #F4F1FE 100%)' }} />
        <div className="flex items-end gap-4 px-6 pb-5">
          <div className="-mt-9 flex h-[58px] w-[58px] shrink-0 items-center justify-center overflow-hidden rounded-2xl border-[3px] border-white bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-[0_6px_16px_-6px_rgba(107,71,230,0.6)]">
            {account?.avatar ? <img src={account.avatar} alt={displayName || 'Profile'} className="h-full w-full object-cover" /> : <span className="text-kpi font-semibold">{getInitials(displayName)}</span>}
          </div>
          <div className="min-w-0 pb-0.5">
            <p className="flex items-center gap-2">
              <span className="card-title truncate">{displayName}</span>
              <span className="shrink-0 whitespace-nowrap rounded-md bg-indigo-50 px-1.5 py-0.5 text-meta font-semibold text-indigo-700">Super Admin</span>
            </p>
            <p className="mt-1 truncate text-meta text-slate-500">{account?.email}{account?.company ? ` · ${account.company}` : ''}</p>
          </div>
        </div>
      </section>

      <Panel
        title="Profile Settings"
        subtitle="Update your profile information."
        footer={
          <div className="border-t border-slate-100 bg-slate-50/50 px-6 py-4">
            {error && <p role="alert" className="mb-3 text-ui text-red-600">{error}</p>}
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              {(editingName || editingPhone || (!savedPhone && phone) || companyChanged) && <button type="button" onClick={cancel} className={outlineBtn}>Cancel</button>}
              <button type="button" onClick={save} disabled={!dirty || saving} className={primaryBtn}>{saving ? 'Saving...' : saved ? 'Saved!' : 'Save Changes'}</button>
            </div>
          </div>
        }
      >
        <Row label="Full Name" hint="Shown across the app">
          <div className="flex max-w-sm items-center gap-3">
            <input aria-label="Full name" value={name} disabled={!editingName} onChange={(e) => setName(e.target.value)} className={`${inputClass} ${lockedClass}`} />
            {!editingName && <button type="button" onClick={() => setEditingName(true)} className={editLink}>Edit</button>}
          </div>
        </Row>
        <Row label="Work Email" hint="Used for sign-in">
          <div className="relative max-w-sm">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" strokeWidth={1.8} />
            <input aria-label="Work email" value={account?.email || ''} disabled readOnly className={`${inputClass} ${lockedClass} pl-9`} />
          </div>
          <p className="mt-1.5 text-meta text-slate-500">Your email is your sign-in address and can&apos;t be changed here.</p>
        </Row>
        <Row label="Phone Number" hint="Optional">
          <div className="flex max-w-sm items-center gap-3">
            <PhoneNumberInput
              countryCode={phoneCountryCode}
              number={phone}
              disabled={!phoneEditable}
              onCountryCodeChange={setPhoneCountryCode}
              onNumberChange={setPhone}
            />
            {savedPhone && !editingPhone && <button type="button" onClick={() => setEditingPhone(true)} className={editLink}>Edit</button>}
          </div>
          {phoneEditable && phone.length > 0 && phoneError && <p className="mt-1.5 text-meta text-amber-600">{phoneError}</p>}
        </Row>
        <Row label="Company Name" hint="Optional">
          <input aria-label="Company name" value={company} maxLength={255} placeholder="Your company name" onChange={(e) => setCompany(e.target.value)} className={`${inputClass} max-w-sm`} />
        </Row>
      </Panel>
    </>
  );
}

function AccessSection() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(COMMANDS); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the commands stay visible to copy by hand */ }
  };
  return (
    <>
      <Panel title="Admin access" subtitle="Who can open the Admin Panel, and how it is protected.">
        <ul className="divide-y divide-slate-100">
          {RULES.map((rule) => (
            <li key={rule} className="flex items-start gap-3 px-6 py-4 text-ui text-slate-700">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600"><Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" /></span>
              <span className="min-w-0">{rule}</span>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Grant or revoke access" subtitle="Run these on the server. Admin rights are never changed from the website.">
        <div className="px-6 py-5">
          <div className="relative">
            <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 pr-24 text-meta leading-relaxed text-slate-100">{COMMANDS}</pre>
            <button type="button" onClick={copy} className="absolute right-3 top-3 inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 text-meta font-medium text-white hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300">
              {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />} {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      </Panel>
    </>
  );
}

export default function AdminSettings() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('section');
  const active = NAV.some((n) => n.id === requested) ? requested : 'profile';
  return (
    <>
      <PageHeader icon={Settings} title="Settings" subtitle="Manage your account and the admin access rules." />
      <div className="flex flex-col items-start gap-6 lg:flex-row">
        <nav aria-label="Settings sections" className="flex w-full shrink-0 gap-1 overflow-x-auto pb-1 lg:w-[188px] lg:flex-col lg:overflow-visible lg:pb-0">
          {NAV.map(({ id, label, hint, icon: Icon, group }, i) => (
            <div key={id} className="contents lg:block">
              {(i === 0 || NAV[i - 1].group !== group) && <p className={`eyebrow mb-1.5 hidden px-2.5 lg:block ${i === 0 ? '' : 'mt-5'}`}>{group}</p>}
              <button
                type="button"
                aria-current={active === id ? 'page' : undefined}
                onClick={() => setParams({ section: id }, { replace: true })}
                className={`flex w-full min-w-max items-start gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 lg:min-w-0 ${active === id ? 'border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(18,18,28,0.06)]' : 'border-transparent hover:bg-white/60'}`}
              >
                <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${active === id ? 'text-indigo-600' : 'text-slate-400'}`} strokeWidth={1.8} />
                <span className="leading-tight">
                  <span className="block text-ui font-semibold text-slate-900">{label}</span>
                  <span className="mt-0.5 hidden text-meta text-slate-500 lg:block">{hint}</span>
                </span>
              </button>
            </div>
          ))}
        </nav>
        <div className="w-full min-w-0 flex-1 space-y-5">{active === 'profile' ? <ProfileSection /> : <AccessSection />}</div>
      </div>
    </>
  );
}
