import { createHash, randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const project = process.argv[2];
const file = process.argv[3];
const allowedEmails = [...new Set((process.env.STELLARDO_MIGRATION_EMAILS ?? '').split(',').map(email => email.trim().toLowerCase()).filter(Boolean))];
if (!/^[a-z0-9]{20}$/.test(project ?? '') || !file || allowedEmails.length !== 2 || !allowedEmails.every(email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
  throw new Error('Informe a referência do projeto, o arquivo de origem e as duas contas autorizadas.');
}
const key = (await readFile(resolve('.stellardo-tools/cloud-build/bootstrap-secret'), 'utf8')).trim();
if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('Chave de migração ausente ou inválida.');
const gateway = (await readFile(resolve('.stellardo-tools/cloud-build/gateway-anon'), 'utf8')).trim();
const claims = JSON.parse(Buffer.from(gateway.split('.')[1], 'base64url'));
if (claims.role !== 'anon' || claims.ref !== project) throw new Error('A chave pública precisa pertencer ao projeto indicado.');
const gatewayHeaders = { Authorization: 'Bearer ' + gateway, apikey: gateway };
const empty = file === '--empty';
const database = empty ? { users: [] } : JSON.parse(await readFile(file, 'utf8'));
if (!database.users?.every(user => allowedEmails.includes(user.email))) throw new Error('A base contém contas fora da lista autorizada.');
database.sessions = [];
database.invites = [];
database.cloud = { allowedEmails };
const firstAccessFile = resolve('.stellardo-tools/cloud-build/primeiro-acesso.txt');
if (empty) {
  let code;
  try { code = (await readFile(firstAccessFile, 'utf8')).trim(); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    code = randomBytes(10).toString('hex').toUpperCase().match(/.{5}/g).join('-');
    await writeFile(firstAccessFile, code + '\n', { flag: 'wx', mode: 0o600 });
  }
  const hash = createHash('sha256').update(code.replaceAll('-', '')).digest('hex');
  database.cloud.ownerSetup = { email: allowedEmails[0], hash, expires: Date.now() + 7 * 86_400_000 };
}
const url = 'https://' + project + '.supabase.co/functions/v1/stellardo';
const health = await fetch(url + '/health', { headers: gatewayHeaders, redirect: 'error', signal: AbortSignal.timeout(10_000) });
if (!health.ok || (await health.json()).service !== 'stellardo') throw new Error('A função Stellardo ainda não está disponível no projeto.');
const result = await fetch(url + '/bootstrap', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20_000),
  headers: { ...gatewayHeaders, 'X-Stellardo-Authorization': 'Bootstrap ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify(database) });
if (!result.ok) throw new Error('O Supabase não aceitou a importação (' + result.status + ').');
console.log('Contas migradas com sucesso: ' + (await result.json()).imported);
if (empty) console.log('Base vazia inicializada. Código de primeiro acesso salvo em arquivo local.');
