import React from 'react';
import { useFormContext } from 'react-hook-form';
import InvoiceItemRow from './InvoiceItemRow';

interface InvoiceItemsTableProps {
  fields: any[];
  register: any;
  remove: (idx: number) => void;
}

const InvoiceItemsTable: React.FC<InvoiceItemsTableProps> = ({ fields, register, remove }) => {
  const { watch } = useFormContext();
  const docType = watch('docType');
  const isQuote = docType === 'quote';

  return (
    <div className="invoice-items">
      <div className={`invoice-items-header${isQuote ? ' is-quote' : ''}`}>
        <div>Description</div>
        <div>Qty</div>
        {!isQuote && <div>Unit Price</div>}
        {!isQuote && <div>Amount</div>}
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
          isQuote={isQuote}
        />
      ))}
    </div>
  );
};

export default InvoiceItemsTable;
