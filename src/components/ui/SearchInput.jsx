import { Search } from 'lucide-react';

export default function SearchInput({ value, onChange, placeholder = 'Search...', className = '', highlighted = false, ...rest }) {
  return (
    <div {...rest} className={`relative ${className}`}>
      <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${highlighted ? 'text-indigo-600' : 'text-slate-400'}`} />
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`w-full pl-10 pr-4 py-2 text-ui border rounded-xl ${highlighted ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white'} focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 placeholder:text-slate-500`}
      />
    </div>
  );
}
