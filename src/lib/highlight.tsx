import React from 'react';

/**
 * Highlight matching substring (simple deterministic behavior).
 * Used by autocomplete search results.
 */
export function HighlightMatch({ text, query }: { text: string; query: string }) {
  const q = query?.trim();
  if (!q || q.length < 1) return <>{text}</>;

  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;

  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-primary/20 text-primary rounded-sm px-0.5">{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

