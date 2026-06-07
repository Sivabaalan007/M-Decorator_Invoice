import React from 'react';
import { X } from 'lucide-react';

interface InvoiceItemRowProps {
  field: any;
  idx: number;
  register: any;
  remove: (idx: number) => void;
  fields: any[];
}

const InvoiceItemRow: React.FC<InvoiceItemRowProps> = ({ field, idx, register, remove, fields }) => {
  return (
    <div className="item-table-row" key={field.id}>
      <input
        className="desc"
        placeholder="Description"
        {...register(`items.${idx}.description`, { required: 'Description is required' })}
      />
      <input
        className="qty"
        type="number"
        min={0}
        step={1}
        aria-label="Quantity"
        {...register(`items.${idx}.quantity`, { valueAsNumber: true, min: { value: 0, message: '>= 0' } })}
      />
      <input
        className="price"
        type="number"
        min={0}
        step={0.01}
        aria-label="Unit price"
        {...register(`items.${idx}.unitPrice`, { valueAsNumber: true, min: { value: 0, message: '>= 0' } })}
      />
      <input
        className="amount"
        type="number"
        min={0}
        step={0.01}
        aria-label="Amount"
        {...register(`items.${idx}.amount`, { valueAsNumber: true, min: { value: 0, message: '>= 0' } })}
      />
      <button
        type="button"
        className="danger row-remove-btn redesigned-remove-btn"
        title="Remove item"
        aria-label="Remove item"
        onClick={() => remove(idx)}
        disabled={fields.length === 1}
      >
        <X size={16} aria-hidden />
      </button>
    </div>
  );
};

export default InvoiceItemRow;
