import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { createCloudHandler } from '../../cloud-api.mjs';

const profiles = [
  { key: 'eduardo', name: 'Alex', email: 'alex@example.invalid' },
  { key: 'stella', name: 'Dani', email: 'dani@example.invalid' },
];
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export async function createSimulator({ sendCouplePush } = {}) {
  const state = { accounts: { users: [], sessions: [], cloud: { allowedEmails: profiles.map(profile => profile.email) } }, games: {} };
  const identities = new Map(profiles.map(({ key, name, email }) =>
    [key + '.preview.local', { authId: randomUUID(), displayName: name, email }]));
  const handler = createCloudHandler({
    limit: async () => true,
    transaction: (() => {
      let queue = Promise.resolve();
      return (key, operation, write) => {
        const next = queue.then(async () => {
          const value = structuredClone(state[key]);
          const result = await operation(value);
          if (write) state[key] = value;
          return result;
        });
        queue = next.catch(() => {});
        return next;
      };
    })(),
  }, async token => identities.get(token), {
    relationship: async () => 'Exemplo do simulador. Cada pessoa pode dizer o que gostaria que a outra entendesse. Que pequeno acordo vocês querem experimentar nesta semana?',
    coach: async ({ input }) => {
      const { resumo } = JSON.parse(input);
      const total = resumo.current.expenses;
      return 'Exemplo do simulador. O total de despesas lançadas no período é ' + money.format(total / 100) +
        '. Separem os custos fixos dos gastos variáveis e escolham uma categoria para acompanhar no próximo mês.';
    },
  }, { sendCouplePush });
  const profilesByKey = new Map();
  function dispatch(key, path, { method = 'GET', body, authorization } = {}) {
    const headers = new Headers({ 'X-Stellardo-Supabase': 'Bearer ' + key + '.preview.local' });
    if (authorization) headers.set('X-Stellardo-Authorization', authorization);
    if (body) headers.set('Content-Type', 'application/json');
    return handler(new Request('http://preview.invalid/api/' + path, {
      headers, method, body, ...(body instanceof ReadableStream && { duplex: 'half' }),
    }));
  }
  async function setup(key, path, payload) {
    const response = await dispatch(key, path, { method: 'POST', body: JSON.stringify(payload) });
    if (!response.ok) throw new Error('Não foi possível inicializar o simulador.');
    return response.json();
  }
  for (const { key } of profiles) profilesByKey.set(key, (await setup(key, 'auth/profile', {})).user);
  const { code } = await setup('eduardo', 'couple', { type: 'invite' });
  await setup('stella', 'couple', { type: 'accept', code });

  return async function handle(pathname, options) {
    if (pathname === '/status') return Response.json({ simulator: true });
    const match = /^\/preview\/(eduardo|stella)\/([a-zA-Z0-9/]+)$/.exec(pathname);
    if (!match) return Response.json({ error: 'Página não encontrada.' }, { status: 404 });
    const [, key, route] = match;
    if (route === 'profile') return Response.json({ user: profilesByKey.get(key) });
    return dispatch(key, route, options);
  };
}

async function start() {
  delete process.env.OPENAI_API_KEY;
  delete process.env.GROQ_API_KEY;
  const handle = await createSimulator();
  const port = Number(process.env.STELLARDO_SIMULATOR_PORT || 8090);
  createServer(async (request, response) => {
    try {
      const { pathname } = new URL(request.url, 'http://localhost');
      const result = await handle(pathname, {
        method: request.method,
        body: request.method === 'POST' ? Readable.toWeb(request) : undefined,
        authorization: request.headers['x-stellardo-authorization'],
      });
      response.writeHead(result.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(await result.text());
    } catch {
      if (!response.headersSent) response.writeHead(500, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ error: 'Simulação local indisponível.' }));
    }
  }).listen(port, '127.0.0.1', () => console.log('Simulador Stellardo em 127.0.0.1:' + port));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await start();
