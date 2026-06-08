import React, { useEffect, useRef } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { X } from 'lucide-react';

interface InvoiceItemRowProps {
  field: any;
  idx: number;
  register: any;
  remove: (idx: number) => void;
  fields: any[];
  isQuote?: boolean;
}

const InvoiceItemRow: React.FC<InvoiceItemRowProps> = ({ field, idx, register, remove, fields, isQuote }) => {
  const { control, setValue } = useFormContext();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  
  // Watch fields in the current row
  const qty = useWatch({ control, name: `items.${idx}.quantity` });
  const price = useWatch({ control, name: `items.${idx}.unitPrice` });
  
  const amount = (Number(qty) || 0) * (Number(price) || 0);

  // Sync calculated amount back to the form state
  useEffect(() => {
    setValue(`items.${idx}.amount`, amount);
  }, [amount, setValue, idx]);

  const descRegister = register(`items.${idx}.description`, { required: 'Description is required' });

  return (
    <div className={`item-table-row${isQuote ? ' is-quote' : ''}`} key={field.id}>
      <textarea
        className="desc"
        placeholder="Description"
        rows={1}
        {...descRegister}
        onChange={(e) => {
          descRegister.onChange(e);
          if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
          }
        }}
        ref={(e) => {
          descRegister.ref(e);
          textareaRef.current = e;
          if (e) {
            e.style.height = 'auto';
            e.style.height = `${e.scrollHeight}px`;
          }
        }}
        style={{ overflow: 'hidden', resize: 'none', boxSizing: 'border-box' }}
      />
      <input
        className="qty"
        type="number"
        min={0}
        step={1}
        aria-label="Quantity"
        {...register(`items.${idx}.quantity`, { valueAsNumber: true, min: { value: 0, message: '>= 0' } })}
      />
      {!isQuote && (
        <input
          className="price"
          type="number"
          min={0}
          step={0.01}
          aria-label="Unit price"
          {...register(`items.${idx}.unitPrice`, { valueAsNumber: true, min: { value: 0, message: '>= 0' } })}
        />
      )}
      {!isQuote && (
        <input
          className="amount"
          type="number"
          min={0}
          step={0.01}
          readOnly
          aria-label="Amount"
          {...register(`items.${idx}.amount`, { valueAsNumber: true, min: { value: 0, message: '>= 0' } })}
        />
      )}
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
