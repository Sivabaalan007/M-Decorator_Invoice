import * as Accordion from '@radix-ui/react-accordion';
import React from 'react';
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

type Section<T = unknown> = {
  id: string;
  title: string;
  count: number;
  data?: T;
};

type SortableAccordionProps<T = unknown> = {
  sections: Section<T>[];
  onReorder?: (next: Section<T>[]) => void;
  renderSectionContent: (section: Section<T>) => React.ReactNode;
  defaultOpenIds?: string[];
};

function Chevron({ className }: { className?: string }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SortableItem({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  } as React.CSSProperties;
  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      {children}
    </div>
  );
}

export default function SortableAccordion<T>({
  sections,
  onReorder,
  renderSectionContent,
  defaultOpenIds,
}: SortableAccordionProps<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!active?.id || !over?.id || active.id === over.id) return;
    const oldIndex = sections.findIndex((s) => s.id === active.id);
    const newIndex = sections.findIndex((s) => s.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const next = arrayMove(sections, oldIndex, newIndex);
    onReorder?.(next);
  };

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
        <Accordion.Root type="multiple" defaultValue={defaultOpenIds} className="accordion">
          {sections.map((section) => (
            <SortableItem key={section.id} id={section.id}>
              <Accordion.Item value={section.id} className="accordion-item" data-id={section.id}>
                <Accordion.Header asChild>
                  <Accordion.Trigger className="accordion-trigger">
                    <span aria-hidden style={{ width: 18, height: 18, display: 'inline-block', color: '#9ca3af' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24">
                        <circle cx="9" cy="7" r="1.5" fill="currentColor" />
                        <circle cx="15" cy="7" r="1.5" fill="currentColor" />
                        <circle cx="9" cy="12" r="1.5" fill="currentColor" />
                        <circle cx="15" cy="12" r="1.5" fill="currentColor" />
                        <circle cx="9" cy="17" r="1.5" fill="currentColor" />
                        <circle cx="15" cy="17" r="1.5" fill="currentColor" />
                      </svg>
                    </span>
                    <span className="accordion-title">{section.title}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      {typeof section.count === 'number' && (
                        <span className="accordion-count">{section.count} items</span>
                      )}
                      <Chevron className="accordion-chevron" />
                    </span>
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content className="accordion-content">
                  <div>{renderSectionContent(section)}</div>
                </Accordion.Content>
              </Accordion.Item>
            </SortableItem>
          ))}
        </Accordion.Root>
      </SortableContext>
    </DndContext>
  );
}
