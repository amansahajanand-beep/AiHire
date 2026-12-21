import { Crown } from 'lucide-react';
export const labels = {
  skills: 'Technical Skills',
  experience: 'Experience',
  education: 'Education',
  stability: 'Stability',
  keywords: 'Keywords',
  overall: 'Overall',
};

export const weightage = {
  skills: 40,
  experience: 30,
  education: 15,
  stability: 15,
  keywords: 15,
  overall: 100,
};

// Theme tokens from index.css: --color-primary-violet, --color-score-excellent, -moderate, -low.
const purple = { bar: '#7C3AED', text: '#7C3AED' };
const green = { bar: '#10B981', text: '#10B981' };

const palette = {
  skills: purple,
  experience: purple,
  education: purple,
  stability: purple,
  overall: green,
};

function barStyle(key, value) {
  if (key === 'overall') {
    if (value <= 40) return { bar: '#EF4444', text: '#EF4444' };
    if (value <= 65) return { bar: '#F59E0B', text: '#F59E0B' };
  }
  return palette[key] || green;
}

const categories = ['skills', 'experience', 'education', 'stability'];

// Incoming category values are performance percentages (0-100); the UI shows them weighted
// by the 100-point system: percent / 100 * weight. Overall is the sum of the weighted scores.
export function weightedEntries(breakdown) {
  const present = categories.filter((k) => breakdown?.[k] != null);
  if (present.length === 0) {
    return breakdown?.overall != null ? [['overall', Number(breakdown.overall) || 0]] : [];
  }
  const entries = present.map((k) => {
    const percent = Math.min(Math.max(Number(breakdown[k]) || 0, 0), 100);
    return [k, Math.round((percent / 100) * weightage[k])];
  });
  const overall = entries.reduce((sum, [, score]) => sum + score, 0);
  return [...entries, ['overall', overall]];
}

// `blurScores` blurs the bars and numbers (the category names stay readable): used while 100-Point Evaluation is locked.
// `onUnlock` adds the "Unlock with Advanced Intelligence" button on top of the blurred scores; clicking anywhere on them calls it.
export default function MatchBreakdown({ breakdown, blurScores = false, onUnlock, unlockText = 'Unlock with Advanced Intelligence' }) {
  const entries = weightedEntries(breakdown);
  const blur = blurScores ? 'pointer-events-none select-none blur-[6px]' : '';
  // Open: on narrow cards the label and score share a line with the bar underneath. Locked: one line per row so the unlock button
  // can sit over the bars and leave the names clear.
  const rowCls = blurScores ? 'flex items-center gap-3 @xs:gap-4' : 'grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 @xs:flex @xs:gap-4';
  const labelCls = blurScores ? 'w-28 shrink-0 @xs:w-32' : 'order-1 @xs:w-32 @xs:shrink-0';
  const barCls = blurScores ? 'flex-1' : 'order-3 col-span-2 @xs:order-2 @xs:col-span-1 @xs:flex-1';
  const scoreCls = blurScores ? 'w-16 shrink-0 whitespace-nowrap' : 'order-2 whitespace-nowrap @xs:order-3 @xs:w-16';

  return (
    <div className="@container relative flex flex-col gap-5">
      {entries.map(([key, value]) => {
        const style = barStyle(key, value);
        const max = weightage[key] ?? 100;
        return (
          <div key={key} className={rowCls}>
            <span className={`text-ui font-medium ${labelCls}`} style={{ color: style.text }}>{labels[key] || key}</span>
            <div className={`h-2.5 bg-slate-100 rounded-full overflow-hidden ${barCls} ${blur}`} aria-hidden={blurScores || undefined}>
              <div
                className="h-full rounded-full transition-all duration-700 ease-out"
                style={{ width: `${Math.min(Math.max((value / max) * 100, 0), 100)}%`, backgroundColor: style.bar }}
              />
            </div>
            <span className={`text-ui font-semibold text-right tabular-nums ${scoreCls} ${blur}`} aria-hidden={blurScores || undefined} style={{ color: style.text }}>
              {value} / {max}
            </span>
          </div>
        );
      })}
      {blurScores && onUnlock && (
        <button
          type="button"
          data-evaluation-lock
          onClick={onUnlock}
          aria-label={unlockText === 'Unlock with Advanced Intelligence' ? 'Unlock the 100-Point Evaluation scores with Advanced Intelligence' : 'Upgrade your plan to unlock the 100-Point Evaluation scores'}
          className="absolute inset-0 flex items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 pl-28 @xs:pl-36"
        >
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-2xl bg-white px-2.5 py-1.5 text-center text-meta font-semibold text-indigo-700 shadow-sm ring-1 ring-indigo-200 @xs:px-3">
            <Crown className="hidden h-3.5 w-3.5 @xs:block" strokeWidth={2} aria-hidden="true" />
            {unlockText}
          </span>
        </button>
      )}
    </div>
  );
}
