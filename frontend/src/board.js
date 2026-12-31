export function stats(board) {
  const total = board.lists.reduce((n, l) => n + l.tasks.length, 0);
  const completed = board.lists.reduce((n, l) => n + (l.is_done ? l.tasks.length : 0), 0);
  return { total, completed };
}
export function localDate(offset = 0) {
  const day = new Date();
  day.setDate(day.getDate() + offset);
  return [
    day.getFullYear(),
    String(day.getMonth() + 1).padStart(2, '0'),
    String(day.getDate()).padStart(2, '0'),
  ].join('-');
}
export function matches(task, list, { query, priority, due }) {
  const date = task.due_date;
  if (priority && priority !== task.priority) return false;
  if (due === 'today' && date !== localDate()) return false;
  if (due === 'overdue' && (!date || date >= localDate() || list.is_done)) return false;
  if (due === 'none' && date) return false;
  return (task.content + ' ' + task.description).toLowerCase().includes(query.trim().toLowerCase());
}
export function newBoard(name) {
  return {
    id: crypto.randomUUID(),
    name,
    lists: ['To do', 'In progress', 'Done'].map((title, i) => ({
      title,
      id: crypto.randomUUID(),
      is_done: i === 2,
      tasks: [],
    })),
  };
}
export function sampleBoards() {
  const site = newBoard('Website redesign');
  site.lists.splice(2, 0, {
    id: crypto.randomUUID(),
    title: 'In review',
    tasks: [],
    is_done: false,
  });
  const samples = [
    [
      [
        'Map the new site structure',
        'high',
        1,
        'Group pages by audience and check the main navigation.',
      ],
      ['Collect customer stories', 'medium', 3, 'Choose three stories for the homepage.', 'hills'],
      ['Write the FAQ section', 'low', 6, 'Address pricing, onboarding and support.'],
    ],
    [
      [
        'Design the landing page',
        'high',
        0,
        'Explore layouts for the hero and the feature sections.',
        'orbit',
      ],
      ['Build the pricing table', 'medium', 2, 'Include a monthly and annual billing option.'],
      ['Review mobile navigation', 'low', 4, 'Check touch targets on small screens.'],
    ],
    [
      [
        'Polish onboarding copy',
        'medium',
        1,
        'Read the flow aloud and trim repeated instructions.',
      ],
      [
        'Update the brand palette',
        'high',
        2,
        'Check contrast in both light and dark mode.',
        'palette',
      ],
    ],
    [
      ['Kickoff meeting', 'low', -5, 'Agree on scope, milestones and launch date.'],
      ['Audit existing pages', 'medium', -3, 'Review old links and accessibility.'],
      ['Define the type scale', 'low', -2, 'Document sizes for headings and body text.'],
    ],
  ];
  site.lists.forEach((list, i) => {
    list.tasks = samples[i].map(([content, priority, offset, description, cover]) => ({
      id: crypto.randomUUID(),
      content,
      priority,
      due_date: localDate(offset),
      description,
      cover,
    }));
  });
  const releases = newBoard('Product launch');
  releases.lists[0].tasks.push({
    id: crypto.randomUUID(),
    content: 'Prepare launch checklist',
    priority: 'high',
    description: 'Include docs, email and changelog.',
    due_date: localDate(3),
  });
  const editorial = newBoard('Content calendar');
  editorial.lists[1].tasks.push({
    id: crypto.randomUUID(),
    content: 'Draft the newsletter',
    priority: 'medium',
    description: '',
    due_date: null,
  });
  return [site, releases, editorial];
}
// One local representation for guest changes and optimistic account moves.
export function apply(board, action) {
  const next = structuredClone(board);
  const { type, listId, id, data, position } = action;
  const list = next.lists.find((l) => l.id === listId);
  switch (type) {
    case 'createList':
      next.lists.push({ ...data, id, tasks: [] });
      break;
    case 'editList':
      Object.assign(list, data);
      break;
    case 'deleteList':
      next.lists = next.lists.filter((l) => l.id !== listId);
      break;
    case 'moveList':
      next.lists.splice(position, 0, ...next.lists.splice(next.lists.indexOf(list), 1));
      break;
    case 'createTask':
      list.tasks.push({ ...data, id });
      break;
    case 'editTask':
      Object.assign(
        list.tasks.find((t) => t.id === id),
        data,
      );
      break;
    case 'deleteTask':
      list.tasks = list.tasks.filter((t) => t.id !== id);
      break;
    case 'moveTask': {
      const dest = next.lists.find((l) => l.id === action.target);
      const index = list.tasks.findIndex((t) => t.id === id);
      if (!dest || index < 0) throw Error('The board changed. Reload and try again.');
      dest.tasks.splice(position, 0, ...list.tasks.splice(index, 1));
      break;
    }
    default:
      throw Error('Unknown operation');
  }
  return next;
}
