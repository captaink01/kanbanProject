import { write } from '../storage';
import { useEffect, useRef, useState } from 'react';
import { Moon, Sun, X, MoreHorizontal } from 'lucide-react';
export function Theme() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  function toggle() {
    const mode = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = mode;
    write('daymark.theme', mode);
    setDark(!dark);
  }
  return (
    <button type="button" className="icon" aria-label={label} title={label} onClick={toggle}>
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
export function Dialog({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="surface">
        <div className="row spread">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Menu({ name, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    function dismiss(e) {
      if (!ref.current?.contains(e.target) || e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', dismiss);
    };
  }, [open]);
  return (
    <div className="menu" ref={ref}>
      <button
        className="icon"
        aria-label={name + ' options'}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <MoreHorizontal />
      </button>
      {open && (
        <div className="options" onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  );
}
export function Confirm({ message, onConfirm, close, busy }) {
  return (
    <Dialog title="Confirm deletion" close={close}>
      <p>{message}</p>
      <div className="actions">
        <button className="secondary" onClick={close}>
          Cancel
        </button>
        <button disabled={busy} className="danger" onClick={onConfirm}>
          Delete
        </button>
      </div>
    </Dialog>
  );
}
export function NameForm({ kind, item, save, close, busy }) {
  const list = kind === 'column';
  const initial = list ? item?.title : item?.name;
  return (
    <Dialog title={(item ? 'Rename ' : 'New ') + kind} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const value = String(data.get('name')).trim();
          if (value) save(list ? { title: value, is_done: data.has('done') } : { name: value });
        }}
      >
        <label>
          {list ? 'Column name' : 'Project name'}
          <input
            name="name"
            autoFocus
            maxLength={100}
            defaultValue={initial || ''}
            required
            pattern=".*\S.*"
          />
        </label>
        {list && (
          <label className="row">
            <input type="checkbox" name="done" defaultChecked={item?.is_done} />
            Count these tasks as completed
          </label>
        )}
        <div className="actions">
          <button className="secondary" type="button" onClick={close}>
            Cancel
          </button>
          <button disabled={busy} className="primary">
            {item ? 'Save changes' : 'Create ' + kind}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
const steps = [
  [
    'Plan a task',
    'Open a project and choose New task. Give it a title, priority and due date. Select any task title to edit the details.',
  ],
  [
    'Move work forward',
    'Drag a card to another column or use its two-arrow button to choose a destination and position. On a phone, swipe across the board to see more columns.',
  ],
  [
    'Track progress',
    'Move a card into Done to update the project’s progress. You can also open a column’s menu and choose Rename column to change how it counts toward completion.',
  ],
  [
    'Find your work',
    'Search by title or description and use Filters to see what is due today. Clear filters to drag again. Your demo changes stay on this device. Reset demo brings the examples back.',
  ],
];
export function Tour({ close }) {
  const [step, go] = useState(0);
  return (
    <Dialog title="Board tour" close={close}>
      <section className="tour" aria-live="polite">
        <small>
          Step {step + 1} of {steps.length}
        </small>
        <h3>{steps[step][0]}</h3>
        <p>{steps[step][1]}</p>
      </section>
      <div className="actions">
        {step > 0 && (
          <button className="secondary" onClick={() => go(step - 1)}>
            Back
          </button>
        )}
        {step === steps.length - 1 ? (
          <button className="primary" onClick={close}>
            Finish
          </button>
        ) : (
          <button className="primary" onClick={() => go(step + 1)}>
            Next
          </button>
        )}
      </div>
    </Dialog>
  );
}
export function Skeleton({ children }) {
  return (
    <div className="loading" role="status">
      {children}
      <div className="skeleton" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
