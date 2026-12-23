import { SECURITY_RESPONSE_HEADERS, buildCorsHeaders } from '../../src/security.js';

interface NetlifyEvent {
  headers?: Record<string, string | undefined>;
}

export const handler = async (event: NetlifyEvent) => {
  const origin = event?.headers?.origin || event?.headers?.Origin;
  return {
    statusCode: 200,
    headers: {
      ...SECURITY_RESPONSE_HEADERS,
      ...buildCorsHeaders(origin, 'GET, OPTIONS', ''),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ok: true, uptime: process.uptime() }),
  };
};

