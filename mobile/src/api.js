import settings from '../cloud-settings.generated';

export async function request(path, session, body, roomToken) {
  const headers = { Apikey: settings.key, Authorization: 'Bearer ' + settings.key };
  if (session) {
    if (path.startsWith('games/')) headers['X-Stellardo-Session'] = 'Bearer ' + session.token;
    else headers['X-Stellardo-Authorization'] = 'Bearer ' + session.token;
    if (session.user) headers['X-Stellardo-Account'] = session.user.id;
  }
  if (roomToken) headers['X-Stellardo-Authorization'] = 'Bearer ' + roomToken;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    response = await fetch(settings.endpoint + '/api/' + path, {
      method: body === undefined ? 'GET' : 'POST', headers, credentials: 'omit',
      body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal,
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(result.error || 'O servidor não conseguiu concluir o pedido.'), { status: response.status });
    return result;
  } catch (error) {
    if (error.status) throw error;
    throw new Error('Não foi possível acessar o Stellardo. Verifique a conexão e tente novamente.');
  } finally {
    clearTimeout(timeout);
  }
}
