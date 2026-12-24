// Adapted from React Bits SpotlightCard (David Haz), pinned source:
// https://github.com/DavidHDev/react-bits/tree/4c8848811a1add254042c81babee510492d962b2/src/content/Components/SpotlightCard
// License: ./LICENSE.md. Simplified to a local, pointer-scoped CSS light:
// no global pointer listeners, layout-changing transforms or continuous RAF.
import { useRef, type ReactNode } from 'react';
import { useReducedMotion } from '../useReducedMotion';

export function SpotlightCard({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  return (
    <div
      ref={root}
      className={`spotlight-card ${className}`}
      onPointerMove={(event) => {
        if (reduced || event.pointerType === 'touch') return;
        const rect = event.currentTarget.getBoundingClientRect();
        root.current?.style.setProperty(
          '--spotlight-x',
          `${event.clientX - rect.left}px`,
        );
        root.current?.style.setProperty(
          '--spotlight-y',
          `${event.clientY - rect.top}px`,
        );
        root.current?.style.setProperty('--spotlight-opacity', '1');
      }}
      onPointerLeave={() => {
        root.current?.style.setProperty('--spotlight-opacity', '0');
      }}
    >
      {children}
    </div>
  );
}
