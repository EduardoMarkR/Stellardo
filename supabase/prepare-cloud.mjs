import { createHash, randomBytes } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';

const folder = resolve('.stellardo-tools/cloud-build');
const secretPath = resolve(folder, 'bootstrap-secret');
const migration = new URL('./migrations/20261207000100_stellardo_private_state.sql', import.meta.url);
await mkdir(folder, { recursive: true });
try { await writeFile(secretPath, randomBytes(32).toString('hex'), { flag: 'wx', mode: 0o600 }); }
catch (error) { if (error.code !== 'EEXIST') throw error; }
const key = (await readFile(secretPath, 'utf8')).trim();
if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('Chave de migração inválida.');
const digest = createHash('sha256').update(key).digest('hex');
const schema = await readFile(migration, 'utf8');
const seed = `\ninsert into public.stellardo_store (id, payload)\nselect 'bootstrap', jsonb_build_object('digest', '${digest}')\nwhere exists (select 1 from public.stellardo_store where id = 'accounts' and revision = 0)\non conflict (id) do nothing;\n`;
createServer(async (request, response) => {
  const value = request.url === '/schema' ? schema + seed : request.url === '/function' ? await readFile(resolve(folder, 'stellardo.js'), 'utf8') : null;
  if (request.method !== 'GET' || !value) { response.writeHead(404).end(); return; }
  response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  response.end(value);
}).listen(4210, '127.0.0.1', () => console.log('Pacote do Supabase disponível localmente.'));
