import { Crown } from 'lucide-react';

/**
 * Premium marker: a crown icon (the one the Pricing page uses for Growth) as a lavender rounded tile (same look as the Pricing page). With `onClick` it is a button (visible tile 24 px, click area 32 px) whose tooltip
 * and accessible name are "Premium"; without it, it is a plain icon, so it can sit inside another button.
 */
export default function PremiumBadge({ onClick, className = '' }) {
  if (!onClick) {
    return (
      <span
        data-premium-badge
        role="img"
        aria-label="Premium"
        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200 ${className}`}
      >
        <Crown className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
      </span>
    );
  }
  return (
    <button
      type="button"
      data-premium-badge
      onClick={onClick}
      aria-label="Premium: learn about Advanced Intelligence"
      title="Premium: Advanced Intelligence"
      className={`group inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${className}`}
    >
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200 transition-colors group-hover:bg-indigo-100">
        <Crown className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
      </span>
    </button>
  );
}
