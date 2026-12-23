import { SECURITY_RESPONSE_HEADERS, buildCorsHeaders } from '../src/security.js';

interface VercelRequest {
  headers?: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  setHeader(name: string, value: string): void;
  status(code: number): { send: (body: string) => void };
}

export default function handler(req: VercelRequest, res: VercelResponse) {
  const rawOrigin = req?.headers?.origin;
  const origin = Array.isArray(rawOrigin) ? rawOrigin[0] : rawOrigin;
  for (const [k, v] of Object.entries(SECURITY_RESPONSE_HEADERS)) {
    res.setHeader(k, v);
  }
  for (const [k, v] of Object.entries(buildCorsHeaders(origin, 'GET, OPTIONS', ''))) {
    res.setHeader(k, v);
  }
  res.setHeader('Content-Type', 'application/json');
  res.status(200).send(JSON.stringify({ ok: true, uptime: process.uptime() }));
}

