const variants = {
  primary: 'btn-3d btn-primary-3d bg-indigo-600 text-white hover:bg-indigo-700 focus:ring-indigo-500',
  secondary: 'btn-3d btn-secondary-3d bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 focus:ring-indigo-500',
  ghost: 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]',
  danger: 'btn-3d btn-danger-3d bg-red-600 text-white hover:bg-red-700 focus:ring-red-500',
  outline: 'btn-3d btn-secondary-3d border border-indigo-600 text-indigo-600 hover:bg-indigo-50 focus:ring-indigo-500',
};

const sizes = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2 text-sm',
  lg: 'px-6 py-2.5 text-sm',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  type = 'button',
  onClick,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
