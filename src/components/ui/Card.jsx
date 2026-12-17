export default function Card({ children, className = '', padding = true, ...rest }) {
  return (
    <div {...rest} className={`bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(18,18,28,0.04)] ${padding ? 'p-6' : ''} ${className}`}>
      {children}
    </div>
  );
}

/** `as` sets the heading level of the title (default h3, so pages that already use CardHeader are unchanged). */
export function CardHeader({ title, subtitle, action, icon: Icon, className = '', as: Heading = 'h3' }) {
  return (
    <div className={`flex items-start justify-between mb-4 ${className}`}>
      <div>
        {title && (
          <Heading className={`card-title ${Icon ? 'flex items-center gap-2' : ''}`}>
            {Icon && <Icon className="w-[18px] h-[18px] shrink-0 text-indigo-600" strokeWidth={2} aria-hidden="true" />}
            {title}
          </Heading>
        )}
        {subtitle && <p className="text-meta text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
