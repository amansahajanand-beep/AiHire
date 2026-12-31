import { useEffect, useState } from 'react';

// True only while the page first opens. Meanwhile, sections below the first screen are not laid out or painted
// (faster first view on phones). After that everything is drawn, so tools that read on-screen text see every heading.
export default function useFirstLoad() {
  const [firstLoad, setFirstLoad] = useState(true);
  useEffect(() => {
    const EVENTS = ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'scroll', 'keydown'];
    let timer;
    const done = () => setFirstLoad(false);
    const arm = () => {
      EVENTS.forEach((e) => window.addEventListener(e, done, { once: true, passive: true }));
      timer = setTimeout(done, 8000);
    };
    if (document.readyState === 'complete') arm();
    else window.addEventListener('load', arm, { once: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('load', arm);
      EVENTS.forEach((e) => window.removeEventListener(e, done));
    };
  }, []);
  return firstLoad;
}
