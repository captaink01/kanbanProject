// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { Theme } from '../src/components/Controls';
import TaskForm from '../src/components/TaskForm';
afterEach(cleanup);
// jsdom lacks native modal methods. Browser tests exercise real dialog behavior.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
it('sets a readable mode label and remembers the theme', () => {
  render(<Theme />);
  fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(localStorage.getItem('daymark.theme')).toBe('dark');
  fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
  expect(localStorage.getItem('daymark.theme')).toBe('light');
});
it('rejects whitespace and submits trimmed titles and nullable dates', () => {
  const save = vi.fn();
  render(<TaskForm save={save} listId="a" lists={[{ id: 'a', title: 'To do' }]} />);
  const input = screen.getByLabelText('Task title');
  const button = screen.getByText('Create task');
  fireEvent.change(input, { target: { value: '   ' } });
  fireEvent.click(button);
  expect(save).not.toHaveBeenCalled();
  expect(screen.getByRole('alert').textContent).toMatch(/title/);
  fireEvent.change(input, { target: { value: '  Review  ' } });
  fireEvent.click(button);
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      type: 'createTask',
      listId: 'a',
      data: { content: 'Review', priority: 'medium', description: '', due_date: null },
    }),
  );
});
