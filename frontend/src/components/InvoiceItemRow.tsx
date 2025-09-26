import React from 'react';

interface InvoiceItemRowProps {
  field: any;
  idx: number;
  register: any;
  remove: (idx: number) => void;
  fields: any[];
}


const InvoiceItemRow: React.FC<InvoiceItemRowProps> = ({ field, idx, register, remove, fields }) => {
  return (
    <div
      className="item-table-row"
      key={field.id}
      style={{
        display: 'grid',
        gridTemplateColumns: '2.5fr 1fr 1fr 1fr 0.7fr', // Add one more column for Amount
        alignItems: 'center',
        gap: '0.5rem',
        background: '#fff',
        borderRadius: '12px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
        padding: '10px 0',
        marginBottom: '8px',
        border: '1px solid #ece7fa',
        transition: 'box-shadow 0.2s',
        minHeight: '56px',
        position: 'relative',
        fontSize: '1rem',
      }}
      onMouseEnter={e => (e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.10)')}
      onMouseLeave={e => (e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.06)')}
    >
      <input
        className="desc"
        placeholder="Description"
        {...register(`items.${idx}.description`, { required: 'Description is required' })}
        style={{
          width: '98%',
          padding: '10px 12px',
          borderRadius: '8px',
          border: '1.2px solid #d1c4e9',
          background: '#f8f8ff',
          outline: 'none',
          fontSize: '1rem',
          transition: 'border 0.2s',
        }}
      />
      <input
        className="qty"
        type="number"
        min={0}
        step={1}
        {...register(`items.${idx}.quantity`, { valueAsNumber: true, min: { value: 0, message: '>= 0' } })}
        style={{
          width: '80%',
          padding: '10px 8px',
          borderRadius: '8px',
          border: '1.2px solid #d1c4e9',
          background: '#f8f8ff',
          textAlign: 'center',
          outline: 'none',
          fontSize: '1rem',
          transition: 'border 0.2s',
        }}
      />
      <input
        className="price"
        type="number"
        min={0}
        step={0.01}
        {...register(`items.${idx}.unitPrice`, { valueAsNumber: true, min: { value: 0, message: '>= 0' } })}
        style={{
          width: '80%',
          padding: '10px 8px',
          borderRadius: '8px',
          border: '1.2px solid #d1c4e9',
          background: '#f8f8ff',
          textAlign: 'center',
          outline: 'none',
          fontSize: '1rem',
          transition: 'border 0.2s',
        }}
      />
      {/* Amount column (editable) */}
      <input
        className="amount"
        type="number"
        min={0}
        step={0.01}
        {...register(`items.${idx}.amount`, { valueAsNumber: true, min: { value: 0, message: '>= 0' } })}
        style={{
          width: '80%',
          padding: '10px 8px',
          borderRadius: '8px',
          border: '1.2px solid #e0e0e0',
          background: '#fff',
          textAlign: 'center',
          outline: 'none',
          fontSize: '1rem',
          color: '#333',
        }}
        aria-label="Amount"
      />
      <button
        type="button"
        className="danger row-remove-btn redesigned-remove-btn"
        title="Remove item"
        aria-label="Remove item"
        onClick={() => remove(idx)}
        disabled={fields.length === 1}
        style={{
          background: fields.length === 1 ? '#f3f3f3' : 'linear-gradient(135deg, #ff6a6a 0%, #ffb199 100%)',
          color: fields.length === 1 ? '#aaa' : '#fff',
          border: 'none',
          borderRadius: '50%',
          width: '34px',
          height: '34px',
          fontSize: '1.2rem',
          boxShadow: fields.length === 1 ? 'none' : '0 2px 8px rgba(255,106,106,0.15)',
          cursor: fields.length === 1 ? 'not-allowed' : 'pointer',
          transition: 'background 0.2s, box-shadow 0.2s',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        ✕
      </button>
    </div>
  );
};

export default InvoiceItemRow;
