import { expect, it } from 'vitest';
import { apply, stats, matches, sampleBoards, localDate } from '../src/board';

it('keeps order after deleting a card and moving the last one', () => {
  const [board] = sampleBoards();
  const list = board.lists[0];
  const [a, b, c] = list.tasks;
  const deleted = apply(board, { type: 'deleteTask', listId: list.id, id: a.id });
  const moved = apply(deleted, {
    type: 'moveTask',
    listId: list.id,
    target: list.id,
    id: c.id,
    position: 0,
  });
  expect(moved.lists[0].tasks).toEqual([c, b]);
  expect(board.lists[0].tasks).toEqual([a, b, c]);
});
it('tracks completion by column setting after a rename, reorder and move', () => {
  const [board] = sampleBoards();
  const first = board.lists[0],
    done = board.lists.at(-1);
  const renamed = apply(board, { type: 'editList', listId: done.id, data: { title: 'Shipped' } });
  const reordered = apply(renamed, { type: 'moveList', listId: done.id, position: 0 });
  const moved = apply(reordered, {
    type: 'moveTask',
    listId: first.id,
    id: first.tasks[0].id,
    target: done.id,
    position: 0,
  });
  expect(moved.lists[0].title).toBe('Shipped');
  expect(stats(moved)).toEqual({ completed: 4, total: 11 });
});
it('matches description and priority, excluding completed and undated tasks from overdue', () => {
  const filter = { query: ' layout ', priority: 'high', due: 'overdue' };
  const task = {
    content: 'Design',
    description: 'Layout',
    priority: 'high',
    due_date: localDate(-1),
  };
  expect(matches(task, {}, filter)).toBe(true);
  expect(matches(task, { is_done: true }, filter)).toBe(false);
  expect(matches({ ...task, due_date: null }, {}, filter)).toBe(false);
  expect(matches({ ...task, priority: 'low' }, {}, filter)).toBe(false);
});
