import React from 'react';
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  ColumnDef,
} from '@tanstack/react-table';

interface Item {
  description: string;
  quantity: number;
  unitPrice: number;
}

interface InvoiceItemsTableProps {
  items: Item[];
  onChange: (items: Item[]) => void;
  onRemove: (idx: number) => void;
}

function getColumns(onChange: (idx: number, key: keyof Item, value: any) => void, onRemove: (idx: number) => void): ColumnDef<Item>[] {
  return [
    {
      accessorKey: 'description',
      header: () => <span style={{fontSize:'0.85rem'}}>Description</span>,
      cell: ({ row, getValue }) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <input
            value={getValue() as string}
            onChange={e => onChange(row.index, 'description', e.target.value)}
            // compact chip-like style
            style={{ display: 'inline-block', width: '100%', padding: '6px 12px', borderRadius: '999px', border: '1px solid #d6f0c8', background: '#f7fff7', fontSize: '0.85rem', height: '30px', boxSizing: 'border-box', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          />
        </div>
      ),
    },
    {
      accessorKey: 'quantity',
      header: () => <span style={{fontSize:'0.85rem'}}>Qty</span>,
      cell: ({ row, getValue }) => (
        <input
          type="number"
          min={0}
          value={getValue() as number}
          onChange={e => onChange(row.index, 'quantity', Number(e.target.value))}
          // small pill style for qty
          style={{ width: '30%', padding: '6px 10px', borderRadius: '999px', border: '1px solid #d6f0c8', background: '#fff', textAlign: 'center', fontSize: '0.85rem', height: '30px', boxSizing: 'border-box' }}
        />
      ),
    },
    {
      id: 'remove',
      header: () => null,
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => onRemove(row.index)}
          style={{
            background: '#7ec850',
            color: '#fff',
            border: 'none',
            borderRadius: '50%',
            width: '10%',
            height: '22px',
            fontSize: '0.75rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto',
            lineHeight: '1',
            boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
          }}
          aria-label="Remove item"
        >
          ✕
        </button>
      ),
    },
  ];
}

const InvoiceItemsTable: React.FC<InvoiceItemsTableProps> = ({ items, onChange, onRemove }) => {
  // Handler for cell edit
  const handleCellChange = (idx: number, key: keyof Item, value: any) => {
    const updated = items.map((item, i) => i === idx ? { ...item, [key]: value } : item);
    onChange(updated);
  };

  const table = useReactTable({
    data: items,
    columns: getColumns(handleCellChange, onRemove),
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div >
      <table style={{ width: '100%', borderCollapse: 'collapse', borderSpacing: 0 }}>
        <thead style={{ background: '#eafbe2' }}>
          {table.getHeaderGroups().map(headerGroup => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map(header => (
                <th key={header.id} style={{ padding: '2px 4px', fontWeight: 600, color: '#4a7c2c', fontSize: '0.85rem', borderBottom: '1px solid #d6e9d0', textAlign: header.id === 'remove' ? 'center' : 'left', minWidth: header.id === 'description' ? '80px' : '32px', ...(header.id === 'description' ? { width: 'auto', boxSizing: 'border-box' } : {}) }}>
                  {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map(row => (
            <tr key={row.id} style={{ borderRadius: '2px', boxShadow: 'none' }}>
              {row.getVisibleCells().map(cell => (
                <td key={cell.id} style={{ padding: '1px 2px', borderBottom: '1px solid #eafbe2', textAlign: cell.column.id === 'remove' ? 'center' : 'left', background: '#fff', ...(cell.column.id === 'description' ? { width: 'auto', boxSizing: 'border-box' } : {}) }}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default InvoiceItemsTable;
