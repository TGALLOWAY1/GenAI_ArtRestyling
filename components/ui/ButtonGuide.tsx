'use client';

import { HELP, ActionKey } from '@/lib/ui/buttonHelp';

interface ButtonGuideProps {
  actions?: Partial<Record<ActionKey, { label: string; description: string; kbd?: string }>>;
}

export function ButtonGuide({ actions = HELP }: ButtonGuideProps) {
  return (
    <details className="rounded-xl border border-[var(--border)] p-3 bg-[var(--bg-secondary)]">
      <summary className="cursor-pointer font-medium text-[var(--fg-600)] hover:text-[var(--fg-800)] transition-colors">
        Button Guide
      </summary>
      <ul className="mt-2 space-y-2">
        {Object.entries(actions).map(([key, { label, description, kbd }]) => (
          <li key={key} className="text-sm">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[var(--fg-700)]">{label}</span>
              {kbd && (
                <kbd className="rounded border border-[var(--border)] px-1 text-xs text-[var(--fg-500)]">
                  {kbd}
                </kbd>
              )}
            </div>
            <div className="text-[var(--fg-500)] mt-1">{description}</div>
          </li>
        ))}
      </ul>
    </details>
  );
}
