import React from 'react';
import InvoiceItemRow from './InvoiceItemRow';

interface InvoiceItemsTableProps {
  fields: any[];
  register: any;
  remove: (idx: number) => void;
}

const InvoiceItemsTable: React.FC<InvoiceItemsTableProps> = ({ fields, register, remove }) => {
  return (
    <div className="invoice-items">
      <div className="invoice-items-header">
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
