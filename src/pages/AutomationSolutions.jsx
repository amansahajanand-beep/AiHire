import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Bot } from 'lucide-react';
import AutomationAgentCard, { iconMap, tileTone } from '../components/automation/AutomationAgentCard';
import AgentConfigModal from '../components/automation/AgentConfigModal';
import { automationAgents } from '../data/mockData';
import { fetchAutomationSettings, saveAutomationSetting } from '../api/automation';

// Order agents hand work off to each other in the screening chain.
const CHAIN = [
  'AI Job Description Optimizer',
  'AI Resume Screener',
  'AI Candidate Ranker',
  'AI Candidate Summary',
  'AI Interview Question Generator',
];
const CHAIN_LABEL = {
  'AI Job Description Optimizer': 'JD Optimizer',
  'AI Resume Screener': 'Resume Screener',
  'AI Candidate Ranker': 'Candidate Ranker',
  'AI Candidate Summary': 'Candidate Summary',
  'AI Interview Question Generator': 'Interview Questions',
};

// Agents that are not available yet (status 'Coming Soon') are not shown on this page.
// Cards follow the same order as the workflow chain above (JD Optimizer, Resume Screener, Ranker, Summary, Interview Questions).
const chainPos = (name) => { const i = CHAIN.indexOf(name); return i === -1 ? CHAIN.length : i; };
const agents = automationAgents.filter((a) => a.status !== 'Coming Soon').sort((a, b) => chainPos(a.name) - chainPos(b.name));

const defaults = () => Object.fromEntries(agents.map((a) => [a.id, a.status]));
const toStatus = (on) => (on ? 'Active' : 'Available');

export default function AutomationSolutions() {
  // The saved ON/OFF choices live in the database (per account). `statuses` is what is on screen; `confirmed` is the last
  // state the server accepted, which is what we go back to if a save fails.
  const [statuses, setStatuses] = useState(defaults);
  const confirmed = useRef(defaults());
  const [loadState, setLoadState] = useState('loading'); // loading | ready | failed
  const [saving, setSaving] = useState({}); // agentId -> true while its save is in flight
  const [error, setError] = useState('');
  const [configId, setConfigId] = useState(null); // the agent whose Configure panel is open
  const alive = useRef(true);
  const inflight = useRef({}); // set synchronously, so two clicks in the same instant cannot both start a save

  const load = useCallback(() => {
    setLoadState('loading');
    fetchAutomationSettings()
      .then((saved) => {
        if (!alive.current) return;
        const next = defaults();
        for (const a of agents) if (typeof saved[a.id] === 'boolean') next[a.id] = toStatus(saved[a.id]);
        confirmed.current = next;
        setStatuses(next);
        setLoadState('ready');
      })
      .catch(() => alive.current && setLoadState('failed'));
  }, []);

  useEffect(() => {
    alive.current = true;
    load();
    return () => { alive.current = false; };
  }, [load]);

  const setStatus = (id, status) => {
    if (inflight.current[id] || loadState !== 'ready') return; // one save at a time per agent: no conflicting rapid clicks
    inflight.current[id] = true;
    setError('');
    setStatuses((prev) => ({ ...prev, [id]: status }));
    setSaving((prev) => ({ ...prev, [id]: true }));
    saveAutomationSetting(id, status === 'Active')
      .then((enabled) => {
        confirmed.current = { ...confirmed.current, [id]: toStatus(enabled) };
        if (alive.current) setStatuses((prev) => ({ ...prev, [id]: toStatus(enabled) }));
      })
      .catch((e) => {
        if (!alive.current) return;
        setStatuses((prev) => ({ ...prev, [id]: confirmed.current[id] })); // back to the last saved state
        const name = agents.find((a) => a.id === id)?.name || 'this agent';
        setError(`Couldn’t save the change to ${name}: ${e?.message || 'please try again.'} It was left as it was.`);
      })
      .finally(() => {
        inflight.current[id] = false;
        if (alive.current) setSaving((prev) => ({ ...prev, [id]: false }));
      });
  };

  const count = (s) => agents.filter((a) => statuses[a.id] === s).length;
  const ready = loadState === 'ready';
  const closeConfig = useCallback(() => setConfigId(null), []);
  const configAgent = agents.find((a) => a.id === configId) || null;
  const counts = [
    { label: 'active', n: ready ? count('Active') : '–', dot: 'bg-emerald-500' },
    { label: 'available', n: ready ? count('Available') : '–', dot: 'bg-slate-400' },
  ];

  const chain = CHAIN.map((name) => automationAgents.find((a) => a.name === name)).filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-lg bg-indigo-50 text-meta font-medium text-indigo-700">
            <Bot className="w-3 h-3" /> AI Automation
          </span>
          <h1 className="mt-3 font-bold text-slate-900 tracking-tight">Automation Solutions</h1>
          <p className="page-subtitle">Leverage AI agents to automate your hiring workflow.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-meta text-slate-600">
          {counts.map((c) => (
            <span key={c.label} className="inline-flex items-center gap-2 h-8 px-3 rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
              <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
              <b className="font-semibold text-slate-900">{c.n}</b> {c.label}
            </span>
          ))}
        </div>
      </div>

      <div
        data-tour="auto-flow"
        className="rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(18,18,28,0.04)]"
        style={{ background: 'radial-gradient(ellipse at top right, rgba(107,71,230,0.08), transparent 55%), #fff' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="eyebrow text-slate-500!">AGENT WORKFLOW</p>
            <h2 className="mt-2 card-title">How your agents hand off work</h2>
          </div>
          <p className="text-meta text-slate-500">Inactive agents are skipped in the chain</p>
        </div>

        <div className="mt-5 overflow-x-auto pb-1">
          <div className="flex items-stretch min-w-[820px]">
            {chain.map((agent, i) => {
              const on = ready && statuses[agent.id] === 'Active';
              const Icon = iconMap[agent.icon];
              return (
                <Fragment key={agent.id}>
                  <div
                    className={`flex-1 min-w-0 rounded-xl border p-3.5 ${
                      on ? 'border-indigo-100 bg-white' : 'border-slate-100 bg-slate-50/70 opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${on ? tileTone[agent.icon] : 'bg-slate-100 text-slate-400'}`}>
                        <Icon className="w-3.5 h-3.5" strokeWidth={1.8} />
                      </span>
                      <span className="font-mono text-meta text-slate-500">{String(i + 1).padStart(2, '0')}</span>
                    </div>
                    <p className="mt-3 text-meta font-semibold text-slate-900 truncate">{CHAIN_LABEL[agent.name]}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-meta text-slate-500">
                      <span className={`w-1.5 h-1.5 rounded-full ${on ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                      {on ? 'Running' : 'Off'}
                    </p>
                  </div>
                  {i < chain.length - 1 && (
                    <span className="flex items-center px-1.5 text-indigo-300 shrink-0">
                      <ArrowRight className="w-4 h-4" strokeWidth={1.6} />
                    </span>
                  )}
                </Fragment>
              );
            })}
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-ui text-red-800">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <p className="flex-1">{error}</p>
          <button type="button" onClick={() => setError('')} className="font-semibold underline underline-offset-2">Dismiss</button>
        </div>
      )}
      {loadState === 'failed' && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-ui text-amber-900">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <p className="flex-1">We couldn’t load your saved automation settings, so nothing is shown as ON or OFF yet.</p>
          <button type="button" onClick={load} className="h-8 px-3 rounded-lg bg-white border border-amber-300 text-meta font-semibold hover:bg-amber-100">Try again</button>
        </div>
      )}

      <div data-tour="auto-agents" aria-busy={loadState === 'loading'} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {agents.map((agent) => (
          <AutomationAgentCard
            key={agent.id}
            agent={agent}
            status={statuses[agent.id]}
            loading={loadState === 'loading'}
            unavailable={loadState === 'failed'}
            disabled={loadState !== 'ready'}
            saving={!!saving[agent.id]}
            onStatusChange={(s) => setStatus(agent.id, s)}
            onConfigure={() => setConfigId(agent.id)}
          />
        ))}
      </div>

      {configAgent && (
        <AgentConfigModal
          agent={configAgent}
          status={statuses[configAgent.id]}
          saving={!!saving[configAgent.id]}
          disabled={loadState !== 'ready'}
          error={error}
          onStatusChange={(s) => setStatus(configAgent.id, s)}
          onClose={closeConfig}
        />
      )}
    </div>
  );
}
