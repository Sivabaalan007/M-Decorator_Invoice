export const swaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: 'M-Decorator Invoice API',
    version: '1.0.0',
    description: 'API for generating invoice PDFs',
  },
  servers: [{ url: '/' }],
  tags: [
    { name: 'Health', description: 'Service health' },
    { name: 'PDF', description: 'PDF generation' },
  ],
  components: {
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
        required: ['invoiceDate', 'company', 'client'],
        properties: {
          invoiceNumber: { type: 'string' },
          invoiceDate: { type: 'string', format: 'date' },
          dueDate: { type: 'string', format: 'date', nullable: true },
          docType: { type: 'string', enum: ['invoice', 'quote', 'receipt'], nullable: true },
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
            required: ['name'],
            properties: {
              title: { type: 'string', enum: ['Mr', 'Mrs'], nullable: true },
              name: { type: 'string' },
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
        responses: {
          200: {
            description: 'PDF file stream',
            content: {
              'application/pdf': { schema: { type: 'string', format: 'binary' } },
            },
          },
          400: { description: 'Invalid payload' },
          500: { description: 'Server error' },
        },
      },
    },
  },
} as const;
