import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Dialog } from './Controls';
export default function TaskForm({ task, listId, lists, save, close, remove, busy }) {
  const [error, setError] = useState('');
  function submit(e) {
    e.preventDefault();
    const { list, ...data } = Object.fromEntries(new FormData(e.currentTarget));
    data.content = data.content.trim();
    data.due_date = data.due_date || null;
    if (!data.content) {
      setError('Give the task a title.');
      return;
    }
    save({
      type: task ? 'editTask' : 'createTask',
      id: task?.id || crypto.randomUUID(),
      listId: list || listId,
      data,
    });
  }
  return (
    <Dialog title={task ? 'Task details' : 'New task'} close={close}>
      <form onSubmit={submit}>
        <label>
          Task title
          <input
            autoFocus
            name="content"
            placeholder="What needs to be done?"
            maxLength={300}
            required
            defaultValue={task?.content}
          />
        </label>
        <label>
          Description
          <textarea
            name="description"
            rows="4"
            maxLength={5000}
            placeholder="Add context, notes or a link…"
            defaultValue={task?.description}
          />
        </label>
        {!task && (
          <label>
            Column
            <select name="list" defaultValue={listId}>
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="fields">
          <label>
            Priority
            <select name="priority" defaultValue={task?.priority || 'medium'}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>
          <label>
            Due date
            <input
              name="due_date"
              type="date"
              min="0001-01-01"
              max="9999-12-31"
              defaultValue={task?.due_date || ''}
            />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          {task && (
            <button
              type="button"
              className="icon red left"
              aria-label="Delete task"
              onClick={remove}
            >
              <Trash2 />
            </button>
          )}
          <button type="button" className="secondary" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {task ? 'Save changes' : 'Create task'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
export function MoveForm({ task, listId, lists, close, save, busy }) {
  const [target, setTarget] = useState(listId);
  const max = lists.find((l) => l.id === target).tasks.length + (target === listId ? 0 : 1);
  const initial = lists.find((l) => l.id === listId).tasks.findIndex((t) => t.id === task.id);
  return (
    <Dialog title="Move task" close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save({
            type: 'moveTask',
            listId,
            id: task.id,
            target,
            position: Number(e.currentTarget.elements.position.value),
          });
        }}
      >
        <p>{task.content}</p>
        <label>
          Destination
          <select value={target} onChange={(e) => setTarget(e.target.value)}>
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Position
          <select key={target} name="position" defaultValue={target === listId ? initial : max - 1}>
            {Array.from({ length: max }, (_, i) => (
              <option value={i} key={i}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        <div className="actions">
          <button type="button" className="secondary" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            Move task
          </button>
        </div>
      </form>
    </Dialog>
  );
}
