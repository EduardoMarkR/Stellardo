const localServer = process.env.EXPO_PUBLIC_STELLARDO_SIMULATOR_URL;
export const interactivePreview = /^http:\/\/127\.0\.0\.1:\d+$/.test(localServer || '');
export const previewUsers = [{ key: 'eduardo', name: 'Alex' }, { key: 'stella', name: 'Dani' }];

const records = Object.fromEntries(['personalGoals', 'coupleGoals', 'dates', 'market'].map(name =>
  [name, { version: 0, value: [] }]));
records.care = { version: 0, value: { blood: '', allergies: '', medication: '', contact: '', shared: false } };

const previewRoutes = {
  wallet: { accounts: [], entries: [], cards: [], purchases: [], budgets: [], reminders: [] },
  couple: { partner: { name: 'Dani' }, names: ['Alex', 'Dani'], viewer: 'eduardo',
    pairId: 'preview', own: [], shared: [], household: { expenses: [], fixed: [], transfers: [] } },
  records: { records, pairId: 'preview', partner: 'Dani', partnerCare: null },
  notifications: { viewer: 'preview', linked: true, events: [] },
  chores: { linked: true, pairId: 'preview', viewer: 'preview', members: [], tasks: [] },
  'finance/status': { ai: false, bank: false },
  relationship: { linked: true, pairId: 'preview', available: false, approved: false, partnerApproved: false, messages: [] },
};

export async function previewApi(path, body) {
  if (body !== undefined) throw new Error('Simulação. Nenhum registro foi enviado.');
  const data = previewRoutes[path];
  if (!data) throw new Error('Esta ação requer uma conta Stellardo.');
  return data;
}

export function createPreviewApi(profile) {
  return async (path, body, roomToken) => {
    if (!interactivePreview) return previewApi(path, body);
    const headers = {};
    if (roomToken) headers['X-Stellardo-Authorization'] = 'Bearer ' + roomToken;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    let response;
    try {
      response = await fetch(localServer + '/preview/' + profile + '/' + path, {
        headers, method: body === undefined ? 'GET' : 'POST',
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch { throw new Error('Abra o simulador Android com o servidor local conectado.'); }
    const data = await response.json();
    if (!response.ok) throw Object.assign(new Error(data.error || 'O simulador não conseguiu salvar.'), { status: response.status });
    return data;
  };
}
