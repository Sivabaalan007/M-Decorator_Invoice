export interface LineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  amount?: number;
}

export type DocType = 'invoice' | 'quote' | 'receipt';

export interface Invoice {
  invoiceNumber: string;
  invoiceDate: string; // ISO date string
  dueDate?: string; // ISO date string
  docType?: DocType; // 'invoice' | 'quote' | 'receipt'
  designStyle?: 'legacy' | 'modern';
  company: {
    name: string;
    address?: string;
    phone?: string;
    email?: string;
  };
  client: {
  title?: 'Mr' | 'Mrs';
    name?: string;
    address?: string;
    phone?: string;
    email?: string;
  };
  items: LineItem[];
  notes?: string;
  taxRate?: number; // 0-1 e.g. 0.07 for 7%
  subtotal?: number;
  taxAmount?: number;
  totalAmount?: number;
  payment?: {
    amount: number;
    date: string; // ISO
    method?: string;
  type?: 'Advance' | 'Balance';
    reference?: string;
  };
}

