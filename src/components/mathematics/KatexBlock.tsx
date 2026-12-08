import { useEffect, useRef } from 'react';
import katex from 'katex';

interface KatexBlockProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
  ariaLabel?: string;
}

export function KatexBlock({ latex, displayMode = false, className = '', ariaLabel }: KatexBlockProps) {
  const containerRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    try {
      katex.render(latex, el, {
        displayMode,
        throwOnError: false,
        strict: false,
        trust: false,
      });
    } catch {
      el.textContent = latex;
    }
  }, [latex, displayMode]);

  return (
    <span
      ref={containerRef}
      className={className}
      aria-label={ariaLabel ?? latex}
      role="math"
    />
  );
}
