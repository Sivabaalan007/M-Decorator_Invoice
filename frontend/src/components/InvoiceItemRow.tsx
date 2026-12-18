import React, { useEffect, useRef } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { X, EyeOff, Eye, Minus } from 'lucide-react';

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
  const hideAmount = useWatch({ control, name: `items.${idx}.hideAmount` });

  const amount = (qty === '' || price === '') ? '' : ((Number(qty) || 0) * (Number(price) || 0));

  // Sync calculated amount back to the form state
  useEffect(() => {
    if (amount !== '') {
      setValue(`items.${idx}.amount`, amount);
    } else {
      setValue(`items.${idx}.amount`, '');
    }
  }, [amount, setValue, idx]);

  const showHyphen = useWatch({ control, name: `items.${idx}.showHyphen` });

  const descRegister = register(`items.${idx}.description`, { required: 'Description is required' });

  return (
    <div className={`item-table-row${isQuote ? ' is-quote' : ''}`} key={field.id}>
      <textarea
        lang="en-IN"
        spellCheck={true}
        autoCorrect="on"
        autoCapitalize="sentences"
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
        {...register(`items.${idx}.quantity`, { min: { value: 0, message: '>= 0' } })}
      />
      {!isQuote && (
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <input
            className="price"
            type="number"
            min={0}
            step={0.01}
            aria-label="Unit price"
            style={{ width: '100%', opacity: hideAmount ? 0.5 : 1 }}
            {...register(`items.${idx}.unitPrice`, { min: { value: 0, message: '>= 0' } })}
          />
        </div>
      )}
      {!isQuote && (
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <input
            className="amount"
            type="number"
            min={0}
            step={0.01}
            readOnly
            aria-label="Amount"
            style={{ width: '100%', opacity: hideAmount ? 0.5 : 1, textDecoration: hideAmount ? 'line-through' : 'none' }}
            {...register(`items.${idx}.amount`, { min: { value: 0, message: '>= 0' } })}
          />
          <button
            type="button"
            className={`icon-btn${hideAmount ? ' is-muted' : ''}`}
            title={hideAmount ? "Show Amount" : "Hide Amount on PDF"}
            aria-label={hideAmount ? "Show Amount" : "Hide Amount on PDF"}
            onClick={() => setValue(`items.${idx}.hideAmount`, !hideAmount, { shouldDirty: true })}
          >
            {hideAmount ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
          </button>
          <button
            type="button"
            className={`icon-btn${showHyphen ? '' : ' is-muted'}`}
            title={showHyphen ? "Don't show hyphen for empty" : "Show hyphen for empty values"}
            aria-label={showHyphen ? "Don't show hyphen for empty" : "Show hyphen for empty values"}
            onClick={() => setValue(`items.${idx}.showHyphen`, !showHyphen, { shouldDirty: true })}
          >
            <Minus size={16} aria-hidden />
          </button>
        </div>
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
