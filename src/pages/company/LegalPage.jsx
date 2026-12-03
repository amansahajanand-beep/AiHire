import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { CONTACT } from '../../config/site';
import { CARD, PageHero, WRAP } from './ui';

/**
 * Shared layout for the Privacy Policy and Terms & Conditions pages.
 * `sections`: [{ id, title, content: [ 'paragraph' | { list: ['item', ...] } | { contact: true } ] }]
 */
export default function LegalPage({ tag, title, intro, sections }) {
  return (
    <div className="min-w-0 max-w-full pb-4 overflow-x-clip">
      <PageHero tag={tag} title={title} body={intro}>
        <p className="mt-5 text-[12px] text-slate-700">
          Last updated: <span className="font-semibold text-amber-700 bg-amber-50 border border-dashed border-amber-300 rounded-md px-1.5 py-0.5">[Add date]</span>
        </p>
      </PageHero>

      <section className={`${WRAP} mt-10 sm:mt-12`}>
        <div role="note" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-[12.5px] leading-relaxed text-amber-900">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
          <p>
            <strong className="font-semibold">Draft for review.</strong> This document is editable draft content and has not
            been reviewed by a lawyer. Review and complete it, including every item in [square brackets], before publishing.
          </p>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr] lg:gap-12 items-start">
          <nav aria-label="On this page" className={`${CARD} p-4 lg:sticky lg:top-24`}>
            <p className="px-2 text-[11px] font-medium uppercase tracking-[0.14em] text-indigo-700">On this page</p>
            <ol className="mt-2 text-[12.5px]">
              {sections.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="flex gap-2 rounded-lg px-2 py-1.5 font-medium text-slate-800 transition-colors hover:bg-indigo-50 hover:text-indigo-700">
                    <span className="text-slate-400 tabular-nums">{i + 1}.</span> {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className={`${CARD} p-5 sm:p-9`}>
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className={`scroll-mt-24 ${i ? 'mt-9 pt-9 border-t border-slate-100' : ''}`}>
                <h2 className="text-[19px] sm:text-[21px] font-bold tracking-[-0.02em] text-slate-900">
                  <span className="text-indigo-600 tabular-nums">{i + 1}.</span> {s.title}
                </h2>
                <div className="mt-3 space-y-3 text-[13.5px] leading-relaxed text-slate-800">
                  {s.content.map((block, j) => {
                    if (typeof block === 'string') return <p key={j}>{block}</p>;
                    if (block.list) {
                      return (
                        <ul key={j} className="list-disc pl-5 space-y-1.5 marker:text-indigo-400">
                          {block.list.map((item) => <li key={item}>{item}</li>)}
                        </ul>
                      );
                    }
                    return (
                      <p key={j}>
                        You can reach us through our <Link to="/contact-us" className="font-semibold text-indigo-700 underline underline-offset-2 hover:text-indigo-900">Contact Us</Link> page
                        {CONTACT.email ? <> or at <a href={`mailto:${CONTACT.email}`} className="font-semibold text-indigo-700 underline underline-offset-2">{CONTACT.email}</a></> : (
                          <> or at <span className="font-semibold text-amber-700 bg-amber-50 border border-dashed border-amber-300 rounded-md px-1.5 py-0.5">[Add contact email]</span></>
                        )}.
                      </p>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
