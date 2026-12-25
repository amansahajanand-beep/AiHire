import { useEffect } from 'react';

/*
 * A page's own JSON-LD structured data, placed in <head> (never in <body>), with an HTML comment above it saying which
 * schema it is. It is removed when the page is left. The pre-rendered HTML already holds a copy (scripts/prerender.mjs
 * saves the rendered page), so that copy is replaced, not doubled.
 */
export default function HeadJsonLd({ schema }) {
  const label = [schema['@type']].flat().join(', ');
  const text = JSON.stringify(schema, null, 2);
  useEffect(() => {
    const note = ` Structured data (${label}) `;
    document.head.querySelectorAll(`script[data-page-ld="${label}"]`).forEach((old) => {
      const before = old.previousSibling;
      if (before && before.nodeType === 8 && before.nodeValue === note) before.remove();
      old.remove();
    });
    const comment = document.createComment(note);
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.pageLd = label;
    script.textContent = text;
    document.head.append(comment, script);
    return () => {
      comment.remove();
      script.remove();
    };
  }, [label, text]);
  return null;
}
