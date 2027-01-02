import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import Button from '../ui/Button';

const MAX = 50;
const field = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-ui text-slate-900 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200';

const Tool = ({ icon: Icon, label, ...rest }) => (
  <button type="button" title={label} aria-label={label} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35" {...rest}>
    <Icon className="h-4 w-4" aria-hidden="true" />
  </button>
);

/** The questions and answers below a post: [{ question, answer }]. */
export default function FaqEditor({ faqs, onChange }) {
  const [added, setAdded] = useState(-1); // the cursor goes into a new question
  const set = (i, patch) => onChange(faqs.map((faq, n) => (n === i ? { ...faq, ...patch } : faq)));
  const swap = (i, j) => onChange(faqs.map((faq, n) => (n === i ? faqs[j] : n === j ? faqs[i] : faq)));

  return (
    <div className="space-y-4">
      {faqs.map((faq, i) => (
        <div key={i} role="group" aria-label={`FAQ ${i + 1}`} className="rounded-xl border border-slate-200 p-4">
          <div className="mb-2 flex items-center gap-1">
            <span className="flex-1 text-ui font-semibold text-slate-900">FAQ {i + 1}</span>
            <Tool icon={ArrowUp} label={`Move FAQ ${i + 1} up`} disabled={i === 0} onClick={() => swap(i, i - 1)} />
            <Tool icon={ArrowDown} label={`Move FAQ ${i + 1} down`} disabled={i === faqs.length - 1} onClick={() => swap(i, i + 1)} />
            <Tool icon={Trash2} label={`Delete FAQ ${i + 1}`} onClick={() => { setAdded(-1); onChange(faqs.filter((_, n) => n !== i)); }} />
          </div>
          <input value={faq.question} maxLength={300} autoFocus={i === added} onChange={(e) => set(i, { question: e.target.value })} aria-label={`Question ${i + 1}`} placeholder="Question" className={`${field} font-semibold`} />
          <textarea value={faq.answer} maxLength={5000} rows={3} onChange={(e) => set(i, { answer: e.target.value })} aria-label={`Answer ${i + 1}`} placeholder="Answer" className={`${field} mt-2.5 block`} />
        </div>
      ))}
      <Button variant="secondary" disabled={faqs.length >= MAX} onClick={() => { setAdded(faqs.length); onChange([...faqs, { question: '', answer: '' }]); }}><Plus className="h-4 w-4" aria-hidden="true" /> Add FAQ</Button>
    </div>
  );
}
