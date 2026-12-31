import api from './axios';
export async function fetchBoard(id, signal) {
  const { data } = await api.get('/projects/' + id + '/board', { signal });
  return data;
}
export function sendChange(projectId, { type, id, listId, data, position, target }) {
  const lists = '/projects/' + projectId + '/lists';
  const tasks = '/lists/' + listId + '/tasks';
  switch (type) {
    case 'createList':
      return api.post(lists, data);
    case 'editList':
      return api.put(lists + '/' + listId, data);
    case 'deleteList':
      return api.delete(lists + '/' + listId);
    case 'moveList':
      return api.patch(lists + '/' + listId + '/move', { position });
    case 'createTask':
      return api.post(tasks, data);
    case 'editTask':
      return api.put(tasks + '/' + id, data);
    case 'deleteTask':
      return api.delete(tasks + '/' + id);
    case 'moveTask':
      return api.patch(tasks + '/' + id + '/move', { listId: target, position });
    default:
      throw Error('Unknown operation');
  }
}
