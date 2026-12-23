export function buildSwaggerDefinition(requireAuth: boolean) {
  return {
    openapi: '3.0.0',
    info: {
      title: 'M-Decorator Invoice API',
      version: '1.0.0',
      description: 'Generate quote, invoice, receipt, and package PDFs and manage saved history.',
    },
    servers: [{ url: '/', description: 'Current host' }],
    security: requireAuth ? [{ bearerAuth: [] as string[] }] : [],
    tags: [
      { name: 'Health', description: 'Service availability and uptime' },
      { name: 'PDF', description: 'Render invoice, quote, receipt, and package PDFs' },
      { name: 'Invoices', description: 'Read and persist saved invoice history' },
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
            quantity: { type: 'number', nullable: true },
            unitPrice: { type: 'number', nullable: true },
            amount: { type: 'number', nullable: true },
            hideAmount: { type: 'boolean' },
            showHyphen: { type: 'boolean' },
          },
        },
        EncodedInvoiceRequest: {
          type: 'object',
          required: ['encodedPayload'],
          description: 'Optional wrapper accepting a base64-encoded UTF-8 URI-encoded Invoice JSON payload.',
          properties: {
            encodedPayload: { type: 'string' },
            skipSave: { type: 'boolean', description: 'When true on /api/generate-pdf, skips background Firestore save.' },
          },
        },
        Invoice: {
          type: 'object',
          required: ['invoiceDate', 'company'],
          example: {
            invoiceNumber: 'INV-2026-0042',
            invoiceDate: '2026-12-19',
            dueDate: '2026-12-26',
            docType: 'invoice',
            designStyle: 'luxury',
            iconStyle: 'image',
            eventType: 'wedding',
            company: {
              name: 'M-Decorator',
              address: 'Chennai, Tamil Nadu',
              phone: '+91 98765 43210',
              email: 'hello@mdecorator.example',
            },
            client: {
              title: 'Mr',
              name: 'Arun Kumar',
              address: 'Adyar, Chennai',
            },
            items: [{ description: 'Stage Floral Backdrop', quantity: 1, unitPrice: 45000 }],
            taxRate: 0,
            notes: 'Setup begins 4 hours prior to event.',
          },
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
                'elitePackage',
                'premiumPackage',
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
            useCustomTotal: { type: 'boolean', nullable: true },
            customTotal: { type: 'number', nullable: true },
            notes: { type: 'string', nullable: true },
            terms: { type: 'string', nullable: true },
            timeline: {
              type: 'array',
              nullable: true,
              items: {
                type: 'object',
                properties: {
                  time: { type: 'string' },
                  label: { type: 'string' },
                },
              },
            },
            isPackageDoc: { type: 'boolean', nullable: true },
            packageTier: { type: 'string', enum: ['elite', 'premium'], nullable: true },
            packageBadge: { type: 'string', nullable: true },
            packageSets: {
              type: 'array',
              nullable: true,
              items: { type: 'object' },
            },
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
          description: 'Accepts a raw Invoice JSON body or an EncodedInvoiceRequest wrapper.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  oneOf: [
                    { $ref: '#/components/schemas/Invoice' },
                    { $ref: '#/components/schemas/EncodedInvoiceRequest' },
                  ],
                },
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
        delete: {
          tags: ['Invoices'],
          summary: 'Delete a saved invoice from Firestore',
          security: [{ bearerAuth: [] as string[] }],
          parameters: [
            {
              name: 'id',
              in: 'query',
              required: true,
              schema: { type: 'string' },
              description: 'Firestore document id to delete',
            },
          ],
          responses: {
            200: { description: 'Document deleted' },
            400: { description: 'Invalid document id' },
            401: { description: 'Unauthorized' },
            403: { description: 'Forbidden' },
            404: { description: 'Document not found' },
            500: { description: 'Server error' },
          },
        },
      },
      '/api/invoices/migrate': {
        post: {
          tags: ['Invoices'],
          summary: 'Organize legacy flat invoices into categorized account folders with readable IDs',
          security: [{ bearerAuth: [] as string[] }],
          responses: {
            200: { description: 'Migration summary (accountDocId, migratedCount, skippedCount)' },
            401: { description: 'Unauthorized' },
            500: { description: 'Server error' },
          },
        },
      },
      '/api/generate-pdf': {
        post: {
          tags: ['PDF'],
          summary: 'Generate a PDF from invoice data',
          description: 'Accepts a raw Invoice JSON body or an EncodedInvoiceRequest wrapper (with optional skipSave).',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  oneOf: [
                    { $ref: '#/components/schemas/Invoice' },
                    { $ref: '#/components/schemas/EncodedInvoiceRequest' },
                  ],
                },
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
