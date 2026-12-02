import type { ReactNode } from 'react';

/**
 * Label + input + error line. The error span always exists (empty when fine) so the
 * input's aria-describedby="<id>-err" points at it and screen readers read the message.
 */
export function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      <span id={`${id}-err`} className="field-error">{error}</span>
    </div>
  );
}
