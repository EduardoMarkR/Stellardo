export const fitMarketName = 'Refeições Casal Fit da Semana';

export async function syncFitShopping(api, shopping, weekStart, createId) {
  if (!shopping.length) return null;
  let state = await api('records');
  const pairId = state.pairId;
  if (!pairId) return null;

  for (let attempt = 0; attempt < 2; attempt++) {
    const { version, value } = state.records.market;
    const current = value.find(list => list.name === fitMarketName);
    const previous = new Map(current?.items.map(item => [item.name, item]));
    const items = shopping.map(item => {
      const quantity = item.amount + ' ' + item.unit;
      const existing = previous.get(item.name);
      return {
        id: existing?.id ?? createId(), name: item.name, quantity,
        done: current?.fitWeekStart === weekStart && existing?.quantity === quantity && existing.done,
      };
    });
    const list = { id: current?.id ?? createId(), name: fitMarketName, fitWeekStart: weekStart, items };
    const unchanged = current?.fitWeekStart === weekStart && items.length === current.items.length
      && items.every((item, index) => item.id === current.items[index].id && item.quantity === current.items[index].quantity
        && item.done === current.items[index].done);
    if (unchanged) return list.id;
    try {
      await api('records', { kind: 'market', pairId, version,
        value: current ? value.map(item => item.id === current.id ? list : item) : [...value, list] });
      return list.id;
    } catch (error) {
      if (error.status !== 409 || attempt > 0) throw error;
      state = await api('records');
      if (state.pairId !== pairId) throw error;
    }
  }
}
