import { useEffect, useRef, useState } from 'react';
import { suggestSkills } from '../api/jobs';

// How long the job title (and experience) must stay unchanged before the AI is asked.
const DEBOUNCE_MS = 900;

/** Same skill written differently ("Node.js" / "NodeJS"); "C", "C++" and "C#" stay different. */
export const skillKey = (skill) => skill.toLowerCase().replace(/[^\p{L}\p{N}+#]/gu, '');

/**
 * AI-generated skill suggestions for the job being written. Asks again when the title or experience changes, when
 * every suggestion has been added (for further ones), or on retry. status: 'idle' (no title yet, or still typing) | 'loading' | 'done' | 'error'.
 */
export default function useSkillSuggestions({ title, experience, skills }) {
  const cleanTitle = title.trim();
  const cleanExperience = experience.trim();
  const ready = cleanTitle.length >= 2;
  const key = JSON.stringify([cleanTitle, cleanExperience]);
  // `sent` is what Required Skills held when the list was asked for.
  const [result, setResult] = useState({ key: '', status: 'idle', list: [], error: '', sent: '' });
  const [attempt, setAttempt] = useState(0);
  // Read when the request is sent; adding a skill must not ask the AI again.
  const skillsRef = useRef(skills);
  useEffect(() => {
    skillsRef.current = skills;
  }, [skills]);

  useEffect(() => {
    if (!ready) return undefined;
    let cancelled = false; // an answer for an older title is thrown away
    const timer = setTimeout(async () => {
      const sent = skillsRef.current;
      setResult({ key, status: 'loading', list: [], error: '', sent });
      try {
        const data = await suggestSkills({
          title: cleanTitle.slice(0, 255),
          experience: cleanExperience.slice(0, 255),
          skills: sent.slice(0, 4000),
        });
        if (!cancelled) setResult({ key, status: 'done', list: data?.skills || [], error: '', sent });
      } catch (err) {
        if (!cancelled) setResult({ key, status: 'error', list: [], error: err.message || 'Could not suggest skills.', sent });
      }
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ready, key, cleanTitle, cleanExperience, attempt]);

  const current = ready && result.key === key;
  const added = new Set(skills.split(',').map(skillKey).filter(Boolean));
  const suggestions = current ? result.list.filter((s) => !added.has(skillKey(s))) : [];
  // Every suggestion is now in Required Skills: get further ones. (`sent` check: never ask twice for the same list.)
  const usedUp = current && result.status === 'done' && result.list.length > 0 && suggestions.length === 0 && skills !== result.sent;
  useEffect(() => {
    if (usedUp) setAttempt((n) => n + 1);
  }, [usedUp]);

  let status = current ? result.status : 'idle';
  if (usedUp) status = 'loading';
  return {
    status,
    error: current ? result.error : '',
    suggestions,
    retry: () => {
      setResult({ key: '', status: 'idle', list: [], error: '', sent: '' });
      setAttempt((n) => n + 1);
    },
  };
}
