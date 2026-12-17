import { flushSync } from 'react-dom';
import { Eye, EyeOff } from 'lucide-react';

/**
 * The show / hide eye that sits inside a password field. One shared button so every password screen behaves the same.
 *
 * Why it exists: pressing a <button> moves focus off the input, and on a phone that closes the keyboard. So:
 *  - mouse and pointer "down" are cancelled, which stops the focus move (a normal tap elsewhere still dismisses the keyboard);
 *  - the field that had focus keeps it, and its caret/selection is put back after the type switches password <-> text;
 *  - some Android keyboards drop focus a moment AFTER the type changes, so focus is checked once more on the next frame.
 * A keyboard user who Tabs to the eye and presses Enter or Space does not get their focus yanked into the field.
 * It must be rendered inside the same <form> as the field(s) it controls (normally as a sibling of the <input>).
 */
export default function PasswordEyeButton({ shown, onToggle, className = '', iconClassName = 'w-4 h-4' }) {
  const handleClick = (e) => {
    const button = e.currentTarget;
    const sibling = button.parentElement?.querySelector('input');
    // The field being typed in may be a different one from the field beside this eye (Reset Password: one eye, two fields).
    const active = document.activeElement;
    const typingIn = active instanceof HTMLInputElement && active.form && active.form === sibling?.form ? active : null;
    const input = typingIn || (active === sibling ? sibling : null);

    const start = input ? input.selectionStart : null;
    const end = input ? input.selectionEnd : null;
    const dir = input ? input.selectionDirection : null;

    flushSync(onToggle); // apply the type change now, so the caret can be restored on the finished input

    if (!input) return;
    const restore = () => {
      if (document.activeElement !== input) input.focus({ preventScroll: true });
      if (start !== null && end !== null) {
        try {
          input.setSelectionRange(start, end, dir || 'none');
        } catch {
          /* some browsers refuse a selection on certain input types; the focus is already kept */
        }
      }
    };
    restore();
    // Only if the browser let go of focus on its own (nothing is focused now); never pull focus back from somewhere the user moved it.
    requestAnimationFrame(() => {
      if (!document.activeElement || document.activeElement === document.body) restore();
    });
  };

  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => e.preventDefault()}
      onClick={handleClick}
      aria-label={shown ? 'Hide password' : 'Show password'}
      className={`tap-target absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 ${className}`}
    >
      {shown ? <EyeOff className={iconClassName} aria-hidden="true" /> : <Eye className={iconClassName} aria-hidden="true" />}
    </button>
  );
}
