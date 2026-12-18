export function buildSwaggerDefinition(requireAuth: boolean) {
  return {
    openapi: '3.0.0',
    info: {
      title: 'M-Decorator Invoice API',
      version: '1.0.0',
      description: 'API for generating invoice PDFs and managing invoice history',
    },
    servers: [{ url: '/' }],
    security: requireAuth ? [{ bearerAuth: [] as string[] }] : [],
    tags: [
      { name: 'Health', description: 'Service health' },
      { name: 'PDF', description: 'PDF generation' },
      { name: 'Invoices', description: 'Saved invoice history' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Paste a Firebase ID token (JWT) obtained after sign-in.',
        },
      },
      schemas: {
        LineItem: {
          type: 'object',
          required: ['description', 'quantity', 'unitPrice'],
          properties: {
            description: { type: 'string' },
            quantity: { type: 'number' },
            unitPrice: { type: 'number' },
          },
        },
        Invoice: {
          type: 'object',
          required: ['invoiceDate', 'company'],
          properties: {
            invoiceNumber: { type: 'string' },
            invoiceDate: { type: 'string', format: 'date' },
            dueDate: { type: 'string', format: 'date', nullable: true },
            docType: { type: 'string', enum: ['invoice', 'quote', 'receipt'], nullable: true },
            designStyle: {
              type: 'string',
              enum: [
                'legacy',
                'modern',
                'luxury',
                'wedding',
                'corporate',
                'modernMinimal',
                'elegantClassic',
                'southIndianTraditional',
                'weddingReception',
                'weddingAndReception',
                'mandapPandal',
                'floral',
                'royalHeritage',
                'festiveCelebration',
                'contemporaryEvent',
              ],
              nullable: true,
            },
            iconStyle: {
              type: 'string',
              enum: ['abstract', 'image'],
              nullable: true,
            },
            eventType: {
              type: 'string',
              enum: [
                'wedding',
                'reception',
                'birthday',
                'corporate',
                'housewarming',
                'temple',
                'engagement',
                'babyShower',
                'anniversary',
                'other',
              ],
              nullable: true,
            },
            taxRate: { type: 'number', nullable: true },
            notes: { type: 'string', nullable: true },
            company: {
              type: 'object',
              required: ['name'],
              properties: {
                name: { type: 'string' },
                address: { type: 'string', nullable: true },
                phone: { type: 'string', nullable: true },
                email: { type: 'string', nullable: true },
              },
            },
            client: {
              type: 'object',
              properties: {
                title: { type: 'string', enum: ['Mr', 'Mrs'], nullable: true },
                name: { type: 'string', nullable: true },
                address: { type: 'string', nullable: true },
                phone: { type: 'string', nullable: true },
                email: { type: 'string', nullable: true },
              },
            },
            items: {
              type: 'array',
              items: { $ref: '#/components/schemas/LineItem' },
              description: 'Required for invoice and quote. Not required for receipt.',
            },
            payment: {
              type: 'object',
              description: 'Required for receipt: amount (number) and date (ISO). Optional for invoice/quote.',
              properties: {
                amount: { type: 'number' },
                date: { type: 'string', format: 'date' },
                method: { type: 'string' },
                type: { type: 'string', enum: ['Advance', 'Balance'] },
                reference: { type: 'string' },
              },
            },
          },
        },
      },
    },
    paths: {
      '/health': {
        get: {
          tags: ['Health'],
          summary: 'Health check',
          responses: {
            200: {
              description: 'Service is healthy',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      ok: { type: 'boolean' },
                      uptime: { type: 'number' },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/api/invoices': {
        get: {
          tags: ['Invoices'],
          summary: 'List saved invoices for the authenticated user',
          security: [{ bearerAuth: [] as string[] }],
          responses: {
            200: { description: 'Array of saved invoices' },
            401: { description: 'Unauthorized' },
            500: { description: 'Server error' },
          },
        },
        post: {
          tags: ['Invoices'],
          summary: 'Save or update an invoice in Firestore',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Invoice' },
              },
            },
          },
          responses: {
            200: { description: 'Invoice saved' },
            400: { description: 'Invalid payload' },
            401: { description: 'Unauthorized' },
            500: { description: 'Server error' },
          },
        },
      },
      '/api/generate-pdf': {
        post: {
          tags: ['PDF'],
          summary: 'Generate a PDF from invoice data',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Invoice' },
              },
            },
          },
          security: requireAuth ? [{ bearerAuth: [] as string[] }] : [],
          responses: {
            200: {
              description: 'PDF generated successfully',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      ok: { type: 'boolean' },
                      key: { type: 'string' },
                      username: { type: 'string' },
                      time: { type: 'string' },
                      filename: { type: 'string' },
                      data: { type: 'string', description: 'Base64 encoded PDF' },
                    },
                  },
                },
              },
            },
            400: { description: 'Invalid payload' },
            401: { description: 'Unauthorized' },
            500: { description: 'Server error' },
          },
        },
      },
    },
  };
}

export const swaggerDefinition = buildSwaggerDefinition(false);
