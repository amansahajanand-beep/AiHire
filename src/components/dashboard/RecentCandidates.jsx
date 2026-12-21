import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, ArrowRight, ChevronRight, Search, FileText, Sparkles } from 'lucide-react';
import Card, { CardHeader } from '../ui/Card';
import { BUCKET_STYLE, recommendationBucket } from '../../utils/recommendation';
import { RecentCandidatesSkeleton } from './DashboardSkeletons';
import { CARD_PAD_X, CARD_PAD_TOP, VIEW_ALL_BUTTON } from './dashStyles';
import { getInitials, getScoreColor, formatDate, isScreeningFailed, SCREENING_FAILED } from '../../utils/helpers';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchCandidates } from '../../store/slices/candidatesSlice';

const LIST_KEY = 'all::all';

export default function RecentCandidates({ upsell }) {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const list = useAppSelector((s) => s.candidates.lists[LIST_KEY]);
  const rows = (list?.items || [])
    .filter((c) => !['processing', 'queued'].includes(String(c.screeningStatus || '').toLowerCase()))
    .slice(0, 5);
  const loading = list?.status === 'loading' && rows.length === 0;

  useEffect(() => {
    dispatch(fetchCandidates());
  }, [dispatch]);

  return (
    <Card data-tour="dash-recent" padding={false} className="!rounded-2xl overflow-hidden h-full flex flex-col xl:col-span-2">
      <div className={`${CARD_PAD_X} ${CARD_PAD_TOP}`}>
        <CardHeader
          title="Recent Candidates"
          as="h2"
          subtitle="Latest screened profiles from your pipeline"
          className="gap-3"
          action={
            <button
              onClick={() => navigate('/candidates')}
              className={VIEW_ALL_BUTTON}
            >
              View all <ArrowUpRight className="w-3 h-3" />
            </button>
          }
        />
      </div>

      {rows.length === 0 && loading ? (
        <RecentCandidatesSkeleton rows={5} label="Loading candidates" />
      ) : rows.length === 0 ? (
        <div className={`${CARD_PAD_X} pb-10 pt-6 flex flex-col items-center text-center`}>
          <div className="w-14 h-14 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center mb-4">
            <Search className="w-6 h-6 text-slate-400" />
          </div>
          <p className="text-ui text-slate-500 max-w-sm">
            {loading
              ? 'Loading candidates…'
              : 'No screened candidates yet. Upload resumes after selecting a job.'}
          </p>
          {!loading && (
            <button
              onClick={() => navigate('/resume-screening')}
              className="mt-4 inline-flex items-center justify-center px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-ui font-semibold"
            >
              Upload resumes
            </button>
          )}
        </div>
      ) : (
        <>
        {/* Phones: one stacked row per candidate instead of a table that scrolls sideways. */}
        <ul aria-label="Most recently screened candidates" className="sm:hidden border-t border-slate-300 divide-y divide-slate-200">
          {rows.map((c) => {
            const score = c.score || 0;
            const tone = getScoreColor(score);
            const label = isScreeningFailed(c) ? SCREENING_FAILED : c.status;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/candidates/${c.id}`)}
                  aria-label={`View ${c.name}`}
                  className="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-indigo-50/50 transition-colors"
                >
                  <span className="w-9 h-9 bg-indigo-50 rounded-full flex items-center justify-center shrink-0">
                    {/\.pdf$/i.test(c.name || '') ? (
                      <FileText className="w-4 h-4 text-indigo-600" strokeWidth={1.8} />
                    ) : (
                      <span className="text-meta font-semibold text-indigo-700">{getInitials(c.name)}</span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-ui font-semibold text-slate-900 line-clamp-2 break-words">{c.name}</span>
                    <span className="block text-meta text-slate-500 line-clamp-2 break-words">{c.job || '—'}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className={`inline-flex max-w-full items-center gap-1.5 rounded-md px-2 py-1 text-meta font-medium leading-snug text-left ${BUCKET_STYLE[isScreeningFailed(c) ? 'not' : recommendationBucket(c.status)].pill}`}>
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${BUCKET_STYLE[isScreeningFailed(c) ? 'not' : recommendationBucket(c.status)].dot}`} />
                        <span>{label}</span>
                      </span>
                      <span className="text-meta text-slate-500 whitespace-nowrap">{c.screenedOn ? formatDate(c.screenedOn) : '—'}</span>
                    </span>
                  </span>
                  <span className={`shrink-0 text-ui font-semibold tabular-nums ${tone.text}`}>{score}%</span>
                  <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="hidden sm:block overflow-x-auto flex-1">
          {/* fixed column widths keep every row aligned; the rows stretch to fill the card height */}
          <table className="w-full h-full table-fixed min-w-[640px] [&_th:nth-child(-n+3)]:border-r [&_td:nth-child(-n+3)]:border-r [&_th]:border-slate-300 [&_td]:border-slate-200">
            <caption className="sr-only">Most recently screened candidates, with match score, recommendation and applied date</caption>
            <colgroup>
              <col className="w-[36%]" />
              <col className="w-[12%]" />
              <col className="w-[26%]" />
              <col className="w-[16%]" />
              <col className="w-[56px]" />
            </colgroup>
            <thead>
              <tr className="border-y border-slate-300 bg-slate-100 [&_th]:bg-slate-100 [&_th]:text-slate-900">
                <th scope="col" className={`text-center py-2.5 ${CARD_PAD_X}`}>Candidate</th>
                <th scope="col" className="text-center py-2.5 px-4 whitespace-nowrap">Match Score</th>
                <th scope="col" className="text-center py-2.5 px-4">Recommendation</th>
                <th scope="col" className="text-center py-2.5 px-4 whitespace-nowrap">Screened On</th>
                <th scope="col" className="relative py-2.5 px-3"><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 [&>tr]:h-[61px]">
              {rows.map((c) => {
                const score = c.score || 0;
                const tone = getScoreColor(score);
                return (
                  <tr key={c.id} className="hover:bg-indigo-50/50 transition-colors">
                    <td className={`py-3 ${CARD_PAD_X}`}>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-indigo-50 rounded-full flex items-center justify-center shrink-0">
                          {/\.pdf$/i.test(c.name || '') ? (
                            <FileText className="w-3.5 h-3.5 text-indigo-600" strokeWidth={1.8} />
                          ) : (
                            <span className="text-meta font-semibold text-indigo-700">{getInitials(c.name)}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-ui font-semibold text-slate-900 line-clamp-2 break-words" title={c.name}>{c.name}</p>
                          <p className="text-meta text-slate-500 line-clamp-2 break-words" title={c.job || undefined}>{c.job || '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`text-ui font-semibold tabular-nums ${tone.text}`}>{score}%</span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {/* Same colours as the Candidates list: green Recommended, blue Consider, red Not Recommended, amber other. */}
                      {(() => {
                        const bucket = BUCKET_STYLE[isScreeningFailed(c) ? 'not' : recommendationBucket(c.status)];
                        return (
                          <span className={`inline-flex max-w-full items-center gap-1.5 rounded-md px-2 py-1 text-meta font-medium leading-snug text-left ${bucket.pill}`}>
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${bucket.dot}`} />
                            <span>{isScreeningFailed(c) ? SCREENING_FAILED : c.status}</span>
                          </span>
                        );
                      })()}
                    </td>
                    <td className="py-3 px-4 text-center text-meta text-slate-600 whitespace-nowrap">
                      {c.screenedOn ? formatDate(c.screenedOn) : '—'}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => navigate(`/candidates/${c.id}`)}
                        aria-label={`View ${c.name}`}
                        className="w-8 h-8 inline-flex items-center justify-center border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}

      {/* Free plan only: a quiet line about what Advanced Intelligence adds (risks and interview questions are locked on Free). */}
      {upsell && rows.length > 0 && (
        <div className={`${CARD_PAD_X} mt-auto border-t border-slate-200`}>
          <button
            type="button"
            onClick={upsell.onClick}
            className="inline-flex min-h-11 items-center gap-1.5 rounded text-ui font-semibold text-indigo-700 hover:text-indigo-800 hover:underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 lg:min-h-9"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            {upsell.label}
          </button>
        </div>
      )}
    </Card>
  );
}
