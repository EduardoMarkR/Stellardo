const failure = () => Object.assign(new Error('O banco do Stellardo está indisponível. Tente novamente.'), { status: 503 });

export function createCloudStore(baseUrl, serviceKey, send = fetch) {
  if (!baseUrl || !serviceKey) throw failure();
  const root = baseUrl.replace(/\/$/, '') + '/rest/v1/';
  const headers = { apikey: serviceKey, 'Content-Type': 'application/json' };
  if (serviceKey.split('.').length === 3) headers.Authorization = 'Bearer ' + serviceKey;

  async function call(path, { method = 'GET', body, representation = false } = {}) {
    let response;
    try {
      response = await send(root + path, { method, headers: { ...headers, ...(representation ? { Prefer: 'return=representation' } : {}) },
        redirect: 'error', body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(9000) });
    } catch { throw failure(); }
    if (!response.ok) throw failure();
    return response.status === 204 ? null : response.json();
  }

  async function transaction(id, update, write) {
    const path = 'stellardo_store?id=eq.' + encodeURIComponent(id);
    for (let attempt = 0; attempt < 9; attempt++) {
      const [current] = await call(path + '&select=revision,payload');
      if (!current) throw failure();
      const value = await update(current.payload);
      if (!write) return value;
      const saved = await call(path + '&revision=eq.' + current.revision, { method: 'PATCH', representation: true,
        body: { payload: current.payload, revision: current.revision + 1 } });
      if (saved.length) return value;
    }
    throw Object.assign(new Error('Outro registro foi salvo ao mesmo tempo. Tente novamente.'), { status: 409 });
  }

  const limit = (key, maximum) => call('rpc/stellardo_take_attempt', { method: 'POST', body: { attempt_key: key, maximum } });
  const bootstrap = (digest, payload) => call('rpc/stellardo_bootstrap', { method: 'POST', body: { digest, initial_payload: payload } });
  return { transaction, limit, bootstrap };
}
