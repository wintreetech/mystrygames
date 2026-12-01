"use client";

import { DndContext, useDraggable, useDroppable, type DragEndEvent } from "@dnd-kit/core";
import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";

type Item = { id: string; label: string };

function SequenceRow({ item, index, length, change }: { item: Item; index: number; length: number; change: (by: number) => void }) {
  const { transform: displacement, isDragging, setNodeRef: setDragNode, attributes, listeners } = useDraggable({ id: item.id });
  const { setNodeRef: setDropNode, isOver } = useDroppable({ id: item.id });
  const transform = displacement ? `translate3d(${displacement.x}px,${displacement.y}px,0)` : undefined;
  return <li ref={setDropNode} className={isOver && !isDragging ? "sequence-over" : ""}>
    <div ref={setDragNode} style={{ transform, position: "relative", zIndex: isDragging ? 1 : undefined }}>
      <button type="button" className="icon-button drag-grip" {...attributes} {...listeners} aria-label={`Drag ${item.label}`} tabIndex={-1}><GripVertical size={16}/></button>
      <span>{index + 1}. {item.label}</span>
      <div className="sequence-controls"><button type="button" className="icon-button" aria-label={`Move ${item.label} up`} disabled={index === 0} onClick={() => change(-1)}><ChevronUp size={17}/></button>
        <button type="button" className="icon-button" aria-label={`Move ${item.label} down`} disabled={index === length - 1} onClick={() => change(1)}><ChevronDown size={17}/></button></div>
    </div>
  </li>;
}

export function Sequence({ value, onChange }: { value: Item[]; onChange: (items: Item[]) => void }) {
  function move(from: number, to: number) {
    if (to < 0 || to >= value.length || from === to || from < 0) return;
    const items = [...value];
    items.splice(to, 0, items.splice(from, 1)[0]);
    onChange(items);
  }
  function drop(event: DragEndEvent) {
    if (event.over) move(value.findIndex(item => item.id === event.active.id), value.findIndex(item => item.id === event.over?.id));
  }
  return <DndContext onDragEnd={drop}><ol className="sequence-list">{value.map((item, index) => <SequenceRow key={item.id} item={item} index={index} length={value.length} change={by => move(index, index + by)}/>)}</ol></DndContext>;
}
