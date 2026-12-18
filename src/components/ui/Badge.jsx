export default function Badge({ children, className = '' }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-meta font-medium border ${className}`}>
      {children}
    </span>
  );
}
