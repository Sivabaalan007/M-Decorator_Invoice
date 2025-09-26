import React from 'react';
import InvoiceItemRow from './InvoiceItemRow';

interface InvoiceItemsTableProps {
  fields: any[];
  register: any;
  remove: (idx: number) => void;
}

const InvoiceItemsTable: React.FC<InvoiceItemsTableProps> = ({ fields, register, remove }) => {
  return (
    <div>
      <div style={{
        display: 'grid',
        gridTemplateColumns: '2.5fr 1fr 1fr 1fr 0.7fr',
        gap: '0.5rem',
        background: '#eafbe2',
        borderRadius: '8px',
        padding: '8px 0 8px 0',
        marginBottom: '8px',
        fontWeight: 600,
        color: '#4a7c2c',
        fontSize: '0.85rem',
      }}>
        <div>Description</div>
        <div>Qty</div>
        <div>Unit Price</div>
        <div>Amount</div>
        <div></div>
      </div>
      {fields.map((field, idx) => (
        <InvoiceItemRow
          key={field.id}
          field={field}
          idx={idx}
          register={register}
          remove={remove}
          fields={fields}
        />
      ))}
    </div>
  );
};

export default InvoiceItemsTable;
