import { createPublicKey, verify } from 'node:crypto';

const accessError = (status, message) => Object.assign(new Error(message), { status });
const denied = () => accessError(403, 'Abra o endereço privado do Stellardo com um e-mail autorizado.');

function httpsOrigin(value) {
  if (!value) return null;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.origin !== value.replace(/\/$/, '')) {
    throw new Error('Use uma origem HTTPS sem caminho na configuração privada.');
  }
  return url;
}

function decodePart(part) {
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
}

export function pilotAccess(env = process.env) {
  const fields = [env.STELLARDO_PILOT_ORIGIN, env.STELLARDO_PILOT_PROXY_HOST, env.STELLARDO_PILOT_EMAILS];
  if (!fields.some(Boolean)) return null;
  if (!fields.every(Boolean)) throw new Error('Inicie o modo de teste pelo piloto HTTPS.');
  const origin = httpsOrigin(fields[0]);
  const proxyHost = fields[1];
  const allowedEmails = [...new Set(fields[2].split(',').map(email => email.trim().toLowerCase()).filter(Boolean))];
  if (!/^[a-z0-9-]+\.trycloudflare\.com$/.test(origin.hostname) || origin.port
    || !/^stellardo-[a-f0-9]{32}\.invalid$/.test(proxyHost)
    || allowedEmails.length !== 2 || allowedEmails.some(email => !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@gmail\.com$/.test(email))) {
    throw new Error('O piloto precisa de dois endereços Gmail distintos e de um túnel protegido.');
  }
  return request => {
    if (request.socket.remoteAddress !== '127.0.0.1' || request.headers.host !== proxyHost
      || request.headers['x-forwarded-proto'] !== 'https') throw denied();
    return { origin: origin.origin, allowedEmails };
  };
}

export function privateAccess(env = process.env, load = fetch) {
  const fields = [env.STELLARDO_PRIVATE_ORIGIN, env.STELLARDO_ACCESS_ISSUER, env.STELLARDO_ACCESS_AUDIENCE, env.STELLARDO_ACCESS_EMAILS];
  if (!fields.some(Boolean)) return null;
  if (!fields.every(Boolean)) throw new Error('Configure juntos o endereço privado, o emissor, a audiência e os e-mails autorizados.');
  const app = httpsOrigin(env.STELLARDO_PRIVATE_ORIGIN);
  const issuer = httpsOrigin(env.STELLARDO_ACCESS_ISSUER);
  const widget = httpsOrigin(env.STELLARDO_CONNECT_ORIGIN);
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer.hostname) || issuer.port) {
    throw new Error('Informe o domínio da sua equipe no Cloudflare Access como emissor.');
  }
  if (app.hostname === widget?.hostname) throw new Error('A janela bancária precisa ter um hostname separado do Stellardo.');
  const emails = new Set(env.STELLARDO_ACCESS_EMAILS.split(',').map(email => email.trim().toLowerCase()).filter(Boolean));
  if (!emails.size || [...emails].some(email => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw new Error('Informe os e-mails autorizados separados por vírgula.');
  }
  const audience = env.STELLARDO_ACCESS_AUDIENCE.trim();
  if (!/^[a-f0-9]{64}$/i.test(audience)) throw new Error('Informe a tag AUD do aplicativo no Cloudflare Access.');
  const origins = new Map([app, ...(widget ? [widget] : [])].map(url => [url.host, url.origin]));
  let keys = new Map();
  let validUntil = 0;
  let refreshing;

  async function signingKeys() {
    if (Date.now() < validUntil) return keys;
    refreshing ??= (async () => {
      try {
        const response = await load(new URL('/cdn-cgi/access/certs', issuer), { redirect: 'error', signal: AbortSignal.timeout(5000) });
        if (!response.ok) throw new Error();
        const data = await response.json();
        const available = new Map();
        for (const key of data.keys ?? []) {
          if (key.kty !== 'RSA' || key.alg !== 'RS256' || key.use !== 'sig' || typeof key.kid !== 'string') continue;
          available.set(key.kid, createPublicKey({ key, format: 'jwk' }));
        }
        if (!available.size) throw new Error();
        keys = available;
        validUntil = Date.now() + 5 * 60_000;
        return keys;
      } catch {
        throw accessError(503, 'Não foi possível verificar o acesso agora. Tente novamente em instantes.');
      }
    })().finally(() => { refreshing = undefined; });
    return refreshing;
  }

  return async request => {
    const origin = origins.get(request.headers.host?.toLowerCase());
    const assertion = request.headers['cf-access-jwt-assertion'];
    if (!origin || request.socket.remoteAddress !== '127.0.0.1' || typeof assertion !== 'string'
      || assertion.length > 7500 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(assertion)) throw denied();
    const [headerPart, claimsPart, signature] = assertion.split('.');
    let header;
    let claims;
    try {
      header = decodePart(headerPart);
      claims = decodePart(claimsPart);
    } catch { throw denied(); }
    const now = Math.floor(Date.now() / 1000);
    const email = typeof claims?.email === 'string' ? claims.email.toLowerCase() : '';
    if (header?.alg !== 'RS256' || typeof header.kid !== 'string' || claims?.iss !== issuer.origin
      || claims.type !== 'app' || !Array.isArray(claims.aud) || !claims.aud.includes(audience)
      || !Number.isInteger(claims.exp) || claims.exp <= now
      || !Number.isInteger(claims.nbf) || claims.nbf > now + 20
      || typeof claims.sub !== 'string' || !claims.sub || !emails.has(email)) throw denied();
    const key = (await signingKeys()).get(header.kid);
    if (!key || !verify('RSA-SHA256', Buffer.from(headerPart + '.' + claimsPart), key, Buffer.from(signature, 'base64url'))) throw denied();
    return { origin, email };
  };
}
