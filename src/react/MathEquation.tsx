import React from "react";
import katex from "katex";

export function MathBlock({
  tex,
  caption,
}: {
  tex: string;
  caption?: string;
}) {
  const html = katex.renderToString(tex, {
    throwOnError: false,
    displayMode: true,
    trust: true,
    strict: false,
  });

  return (
    <figure className="my-6 max-w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-4 text-[var(--ink-primary)]">
      <div
        suppressHydrationWarning
        className="overflow-x-auto overflow-y-hidden text-center text-base [&_.katex-display]:my-1 [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {caption && (
        <figcaption className="mt-2.5 border-t border-[var(--border-subtle)] pt-2 text-center font-mono text-xs text-[var(--ink-muted)]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

export function InlineMath({ tex }: { tex: string }) {
  const html = katex.renderToString(tex, {
    throwOnError: false,
    displayMode: false,
    trust: true,
    strict: false,
  });

  return (
    <span
      className="inline-block align-baseline text-[var(--ink-primary)]"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
