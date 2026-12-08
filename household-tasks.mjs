export const taskCategories = ['Limpeza', 'Conserto', 'Rotina'];
const idPattern = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const issue = (status, message) => Object.assign(new Error(message), { status });

export function updateTasks(tasks, members, viewer, action) {
  const { id, type } = action;
  if (typeof id !== 'string' || !idPattern.test(id) || !['save', 'check', 'remove'].includes(type)) {
    throw issue(400, 'Confira a tarefa e tente de novo.');
  }
  const existing = tasks.find(task => task.id === id);
  if (type === 'save') {
    const title = typeof action.title === 'string' ? action.title.trim() : '';
    const note = typeof action.note === 'string' ? action.note.trim() : '';
    const { category, assignee, due } = action;
    const validDate = due === '' || (typeof due === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(due)
      && new Date(due + 'T00:00:00Z').toJSON()?.slice(0, 10) === due);
    if (!title || title.length > 80 || note.length > 240 || !taskCategories.includes(category)
      || !['', 'both', ...members].includes(assignee) || !validDate) {
      throw issue(400, 'Confira o título, a categoria, o responsável e a data.');
    }
    const fields = { title, note, category, assignee, due };
    if (!existing && action.version === 0) {
      if (tasks.length >= 500) throw issue(409, 'A lista chegou a 500 tarefas. Exclua tarefas antigas para continuar.');
      return [{ id, ...fields, version: 1, completedBy: null }, ...tasks];
    }
    if (existing && Object.entries(fields).every(([key, value]) => existing[key] === value)) return tasks;
    if (!existing || existing.version !== action.version) throw issue(409, 'Esta tarefa mudou. Feche e abra o formulário para ver a versão atual.');
    return tasks.map(task => task === existing ? { ...task, ...fields, version: task.version + 1 } : task);
  }
  if (type === 'remove' && !existing) return tasks;
  if (type === 'check' && typeof action.done !== 'boolean') throw issue(400, 'Escolha se a tarefa está concluída.');
  if (type === 'check' && existing && Boolean(existing.completedBy) === action.done) return tasks;
  if (!existing || existing.version !== action.version) throw issue(409, 'Esta tarefa mudou. Confira a lista atualizada.');
  if (type === 'remove') return tasks.filter(task => task !== existing);
  return tasks.map(task => task === existing ? { ...task, completedBy: action.done ? viewer : null, version: task.version + 1 } : task);
}
