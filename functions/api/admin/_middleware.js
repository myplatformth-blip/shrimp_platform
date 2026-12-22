// Guards every /api/admin/* call. Cloudflare Access must sit in front of /admin and /api/admin;
// this checks the Access token itself so the API stays closed even if Access is misconfigured.
//
// Environment variables (Cloudflare Pages > Settings > Variables):
//   ACCESS_TEAM_DOMAIN  e.g. yourbuddy.cloudflareaccess.com
//   ACCESS_AUD          the Access application's "Application Audience (AUD) Tag"
//   ADMIN_EMAILS        comma-separated emails allowed in, e.g. my.platform.th@gmail.com
//   DEV_ADMIN           set to "1" only in local development to skip the check
import { bad } from '../../_lib/shop.js';

let certCache = { at: 0, keys: [] };

function b64urlToBytes(s) {
  const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function accessKeys(teamDomain) {
  if (Date.now() - certCache.at < 10 * 60 * 1000 && certCache.keys.length) return certCache.keys;
  const res = await fetch('https://' + teamDomain + '/cdn-cgi/access/certs');
  if (!res.ok) throw new Error('Could not load Access certs');
  const { keys } = await res.json();
  certCache = { at: Date.now(), keys };
  return keys;
}

async function verifyAccessJwt(token, env) {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])));
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1])));
  if (header.alg !== 'RS256') return null;

  const jwk = (await accessKeys(env.ACCESS_TEAM_DOMAIN)).find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(parts[2]),
    new TextEncoder().encode(parts[0] + '.' + parts[1]));
  if (!ok) return null;

  const now = Math.floor(Date.now() / 1000);
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!aud.includes(env.ACCESS_AUD) || payload.exp < now) return null;
  if (payload.iss && payload.iss !== 'https://' + env.ACCESS_TEAM_DOMAIN) return null;
  return payload;
}

export async function onRequest(context) {
  const { request, env } = context;
  if (env.DEV_ADMIN === '1') return context.next();

  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD || !env.ADMIN_EMAILS) {
    return bad('Admin is not set up yet: add ACCESS_TEAM_DOMAIN, ACCESS_AUD and ADMIN_EMAILS.', 503);
  }
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return bad('Sign in required.', 401);

  let claims = null;
  try {
    claims = await verifyAccessJwt(token, env);
  } catch {
    claims = null;
  }
  const allowed = env.ADMIN_EMAILS.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!claims || !allowed.includes(String(claims.email || '').toLowerCase())) return bad('Not allowed.', 403);
  return context.next();
}
