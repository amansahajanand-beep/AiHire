import { ChevronDown } from 'lucide-react';
import { PHONE_COUNTRIES } from '../../utils/phoneNumber';

export default function PhoneNumberInput({ countryCode, number, disabled = false, onCountryCodeChange, onNumberChange }) {
  const fieldClass = 'h-10 border border-slate-200 bg-white px-3 text-ui text-slate-900 shadow-[0_1px_2px_rgba(18,18,28,0.03)] focus:outline-none group-focus-within:border-indigo-400 disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed';

  return (
    <div className="group flex min-w-0 w-full items-stretch rounded-xl focus-within:outline focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-indigo-600">
      {/* Closed, the box shows only the code; the native list (on top, invisible) still shows country name and code. */}
      <div className="relative w-[96px] shrink-0">
        <select
          aria-label="Country calling code"
          autoComplete="tel-country-code"
          value={countryCode}
          disabled={disabled}
          onChange={(event) => onCountryCodeChange(event.target.value)}
          className="peer absolute inset-0 z-10 h-full w-full cursor-pointer text-ui opacity-0 disabled:cursor-not-allowed"
        >
          {PHONE_COUNTRIES.map((country) => (
            <option key={country.code} value={country.code}>{country.name} ({country.code})</option>
          ))}
        </select>
        <div
          aria-hidden
          data-country-code
          className={`${fieldClass} flex w-full items-center justify-between gap-1 rounded-l-xl rounded-r-none border-r-0 tabular-nums ${disabled ? '!bg-slate-50 !text-slate-500' : ''}`}
        >
          {countryCode}
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" strokeWidth={2} />
        </div>
      </div>
      <input
        type="tel"
        // no outline or glow of its own (the site adds one to every text box): the field around both parts shows the focus
        style={{ outline: 'none', boxShadow: 'none' }}
        inputMode="numeric"
        autoComplete="tel-national"
        maxLength={10}
        aria-label="Mobile number without country code"
        value={number}
        disabled={disabled}
        placeholder="10-digit mobile number"
        onChange={(event) => onNumberChange(event.target.value.replace(/\D/g, '').slice(0, 10))}
        className={`${fieldClass} min-w-0 flex-1 rounded-l-none rounded-r-xl`}
      />
    </div>
  );
}
