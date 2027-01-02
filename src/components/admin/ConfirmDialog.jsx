import { useEffect, useRef, useState } from 'react';
import Button from '../ui/Button';

/** "Are you sure?" for an action that visitors would notice. onConfirm may return a promise; a failure is shown and the dialog stays open. */
export default function ConfirmDialog({ title, children, confirmLabel, danger = false, onConfirm, onClose }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal(); // the browser's own modal: keeps Tab inside and closes with Escape
    return () => dialog.close();
  }, []);
  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
      onClose();
    } catch (e) {
      setError(e?.message || 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };
  return (
    <dialog ref={ref} aria-labelledby="confirm-title" onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl backdrop:bg-black/40">
      <h2 id="confirm-title" className="dialog-title">{title}</h2>
      <div className="mt-1.5 break-words text-ui text-slate-600">{children}</div>
      {error && <p role="alert" className="mt-4 rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-ui text-red-700">{error}</p>}
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={busy} autoFocus>Cancel</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={confirm} disabled={busy}>{busy ? 'Please wait...' : confirmLabel}</Button>
      </div>
    </dialog>
  );
}
