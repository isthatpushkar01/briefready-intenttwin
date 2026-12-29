import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function ReviewDialog({
  title,
  children,
  busy,
  error,
  action,
  cancel,
  save,
}: {
  title: string;
  children: ReactNode;
  busy: boolean;
  error: string;
  action: string;
  cancel: () => void;
  save: (fields: FormData) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) cancel();
      }}
      className="m-auto w-[min(92vw,32rem)] max-h-[90dvh] overflow-auto rounded-2xl bg-surface-card text-navy p-6 shadow-xl backdrop:bg-black/50"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) save(new FormData(e.currentTarget));
        }}
        className="grid gap-4 text-sm"
      >
        <h2 className="text-xl font-bold">{title}</h2>
        {children}
        {error && (
          <p role="alert" className="text-red-600">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <button type="button" disabled={busy} onClick={cancel}>
            Cancel
          </button>
          <button disabled={busy} className="rounded-xl bg-primary text-white px-4 py-2 disabled:opacity-60">
            {busy ? 'Saving…' : action}
          </button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}

export function Entry({
  name,
  label,
  value,
  max,
  optional = false,
}: {
  name: string;
  label: string;
  value: string;
  max: number;
  optional?: boolean;
}) {
  return (
    <label>
      {label}
      <textarea
        className="mt-1 block w-full rounded-lg border border-outline p-2 bg-surface-subtle"
        name={name}
        rows={name === 'steps' ? 5 : 2}
        required={!optional}
        maxLength={max}
        defaultValue={value}
      />
    </label>
  );
}
