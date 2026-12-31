import { useState, useEffect, useRef } from 'react';
import { DragDropContext, Droppable } from '@hello-pangea/dnd';
import {
  Plus,
  Trash2,
  Pencil,
  Search,
  X,
  SlidersHorizontal,
  Columns3,
  CalendarDays,
} from 'lucide-react';
import { apply, stats } from '../board';
import { sendChange, fetchBoard } from '../api/boards';
import { Skeleton, Menu, NameForm, Confirm } from '../components/Controls';
import TaskForm, { MoveForm } from '../components/TaskForm';
import Column from '../components/Column';
const empty = { query: '', priority: '', due: '' };
export default function Board({ project, user, updated, projectDialog, toast }) {
  const [board, setBoard] = useState(user ? null : project);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [modal, open] = useState(null);
  const [filters, setFilters] = useState(empty);
  const [expanded, setExpanded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const active = !!(filters.query.trim() || filters.priority || filters.due);
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    fetchBoard(project.id, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setError('');
        setBoard(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not load the latest board.');
      });
    return () => controller.abort();
  }, [project.id, user, attempt]);
  function close() {
    open(null);
  }
  async function change(action) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    close();
    try {
      const next = apply(board, action);
      setBoard(next);
      let confirmed = next;
      if (user) {
        await sendChange(project.id, action);
        confirmed = await fetchBoard(project.id);
        setBoard(confirmed);
      }
      updated(confirmed);
      if (!action.type.startsWith('move'))
        toast(action.type.startsWith('delete') ? 'Deleted' : 'Changes saved');
    } catch (err) {
      setBoard(board);
      if (user) {
        setError('The change could not be confirmed. Reload to see the saved board.');
      }
      toast(err.response?.data?.error || 'Could not confirm changes.', true);
    } finally {
      setBusy(false);
      saving.current = false;
    }
  }
  function onDragEnd({ source, destination, draggableId, type }) {
    if (active || busy || !destination) return;
    if (source.droppableId === destination.droppableId && source.index === destination.index)
      return;
    if (type === 'COLUMN')
      change({ type: 'moveList', listId: draggableId, position: destination.index });
    else
      change({
        type: 'moveTask',
        id: draggableId,
        listId: source.droppableId,
        target: destination.droppableId,
        position: destination.index,
      });
  }
  if (error)
    return (
      <div className="empty">
        <p role="alert">{error}</p>
        <button className="secondary" onClick={() => setAttempt((n) => n + 1)}>
          Reload board
        </button>
      </div>
    );
  if (!board) return <Skeleton>Loading board…</Skeleton>;
  const { completed, total } = stats(board);
  const lists = board.lists;
  const addColumn = () => open({ kind: 'column' });
  const dialogProps = { busy, close };
  return (
    <main className="board">
      <div className="board-head">
        <div className="row spread title-line">
          <div className="row title">
            <h1>{project.name}</h1>
            <Menu name="Project">
              <button onClick={() => projectDialog({ item: project })}>
                <Pencil />
                Rename project
              </button>
              <button
                className="red"
                onClick={() => projectDialog({ item: project, remove: true })}
              >
                <Trash2 />
                Delete project
              </button>
            </Menu>
          </div>
          <div className="row head-actions">
            <div className="progress">
              <span>
                {completed} of {total} done
              </span>
              <progress aria-label="Project progress" value={completed} max={total || 1} />
            </div>
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                lists.length ? open({ kind: 'task', listId: lists[0].id }) : addColumn()
              }
            >
              <Plus />
              {lists.length ? 'New task' : 'New column'}
            </button>
          </div>
        </div>
        <div className="row toolbar">
          <span className="board-label">
            <Columns3 />
            Board
          </span>
          <div className="search">
            <Search />
            <input
              aria-label="Search tasks"
              placeholder="Search tasks"
              type="search"
              value={filters.query}
              onChange={(e) => setFilters({ ...filters, query: e.target.value })}
            />
          </div>
          <button
            className={
              'secondary ' + (expanded || filters.due || filters.priority ? 'selected' : '')
            }
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <SlidersHorizontal />
            Filters
          </button>
          <button className="secondary new-column" disabled={busy} onClick={addColumn}>
            <Plus />
            Column
          </button>
        </div>
        {(expanded || active) && (
          <div className="row filter-row">
            {expanded && (
              <>
                <select
                  aria-label="Filter priority"
                  value={filters.priority}
                  onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
                >
                  <option value="">All priorities</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <label className="row">
                  <CalendarDays />
                  <select
                    aria-label="Filter due date"
                    value={filters.due}
                    onChange={(e) => setFilters({ ...filters, due: e.target.value })}
                  >
                    <option value="">Any date</option>
                    <option value="today">Today</option>
                    <option value="overdue">Overdue</option>
                    <option value="none">No due date</option>
                  </select>
                </label>
              </>
            )}
            {active && (
              <>
                <button className="subtle" onClick={() => setFilters(empty)}>
                  <X />
                  Clear
                </button>
                <span>Clear filters to drag tasks.</span>
              </>
            )}
          </div>
        )}
      </div>
      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable
          droppableId="columns"
          type="COLUMN"
          direction="horizontal"
          isDropDisabled={active || busy}
        >
          {(provided) => (
            <div className="columns" {...provided.droppableProps} ref={provided.innerRef}>
              {lists.map((list, index) => (
                <Column
                  key={list.id}
                  list={list}
                  index={index}
                  count={lists.length}
                  filters={filters}
                  disabled={active || busy}
                  open={open}
                  move={(position) => change({ type: 'moveList', listId: list.id, position })}
                />
              ))}
              {provided.placeholder}
              {!lists.length && (
                <button className="secondary" disabled={busy} onClick={addColumn}>
                  <Plus />
                  Add your first column
                </button>
              )}
            </div>
          )}
        </Droppable>
      </DragDropContext>
      {modal?.kind === 'column' && (
        <NameForm
          {...dialogProps}
          kind="column"
          item={modal.item}
          save={(data) =>
            change({
              type: modal.item ? 'editList' : 'createList',
              listId: modal.item?.id,
              id: crypto.randomUUID(),
              data,
            })
          }
        />
      )}
      {modal?.kind === 'task' && (
        <TaskForm
          {...dialogProps}
          {...modal}
          lists={lists}
          save={change}
          remove={() => open({ ...modal, kind: 'deleteTask' })}
        />
      )}
      {modal?.kind === 'move' && (
        <MoveForm {...dialogProps} {...modal} lists={lists} save={change} />
      )}
      {modal?.kind === 'deleteList' && (
        <Confirm
          {...dialogProps}
          message={'Delete ' + modal.item.title + ' and all ' + modal.item.tasks.length + ' tasks?'}
          onConfirm={() => change({ type: 'deleteList', listId: modal.item.id })}
        />
      )}
      {modal?.kind === 'deleteTask' && (
        <Confirm
          {...dialogProps}
          message={'Delete “' + modal.task.content + '”?'}
          onConfirm={() => change({ type: 'deleteTask', listId: modal.listId, id: modal.task.id })}
        />
      )}
    </main>
  );
}
