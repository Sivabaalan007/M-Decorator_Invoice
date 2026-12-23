import { buildSwaggerDefinition } from '../../src/swagger.js';
import { buildCorsHeaders, SECURITY_RESPONSE_HEADERS } from '../../src/security.js';
import { isAuthRequired } from '../../src/firebaseAdmin.js';

interface NetlifyEvent {
  headers?: Record<string, string | undefined>;
}

export const handler = async (event: NetlifyEvent) => {
  const origin = event?.headers?.origin || event?.headers?.Origin;
  const spec = buildSwaggerDefinition(isAuthRequired());
  return {
    statusCode: 200,
    headers: {
      ...SECURITY_RESPONSE_HEADERS,
      ...buildCorsHeaders(origin, 'GET, OPTIONS', ''),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(spec),
  };
};

