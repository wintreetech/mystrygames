"use client";

import { DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { Fingerprint, GripVertical, Pin, X } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";

export type EvidenceCard = { id: string; label: string; detail?: string; group: string; art?: ReactNode };
export type EvidenceSlot = { id: string; label: string; group: string; value?: string };

function CardFace({ card }: { card: EvidenceCard }) {
  return <>
    <span className="field-card-art" aria-hidden="true">{card.art ?? <Fingerprint size={23} strokeWidth={1.3}/>}</span>
    <span className="field-card-copy"><strong>{card.label}</strong>{card.detail && <small>{card.detail}</small>}</span>
  </>;
}

function DraggableCard({ card, selected, disabled, pick }: { card: EvidenceCard; selected: boolean; disabled: boolean; pick: (keyboard: boolean) => void }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: card.id, disabled });
  return <button type="button" ref={setNodeRef} {...attributes} {...listeners}
    className="field-card" data-dragging={isDragging} aria-pressed={selected} disabled={disabled}
    aria-label={`Pick up ${card.label}`} onClick={event => pick(event.detail === 0)}>
    <GripVertical size={15} className="field-grip" aria-hidden="true"/><CardFace card={card}/>
  </button>;
}

function DropSlot({ slot, card, canPlace, locked, place, clear }: {
  slot: EvidenceSlot; card?: EvidenceCard; canPlace: boolean; locked: boolean; place: () => void; clear?: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: slot.id, disabled: !canPlace || locked });
  return <div ref={setNodeRef} className="field-slot" data-over={isOver} data-ready={canPlace && !locked} data-filled={!!card}>
    <button type="button" className="field-slot-action" disabled={!canPlace || locked} onClick={place} aria-label={`Place in ${slot.label}`}>
      <span className="field-slot-label"><Pin size={14} aria-hidden="true"/>{slot.label}</span>
      <span className="field-slot-value">{card?.label ?? "Drop here"}</span>
    </button>
    {card && clear && <button type="button" className="field-slot-clear" disabled={locked} aria-label={`Remove ${card.label} from ${slot.label}`} onClick={clear}><X size={16}/></button>}
  </div>;
}

export function EvidenceTable({ cards, slots, onPlace, onClear, disabled = false }: {
  cards: EvidenceCard[]; slots: EvidenceSlot[]; onPlace: (card: string, slot: string) => void; onClear?: (slot: string) => void; disabled?: boolean;
}) {
  const id = useId();
  const [selected, setSelected] = useState<string>();
  const [active, setActive] = useState<string>();
  const table = useRef<HTMLDivElement>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const activeCard = cards.find(card => card.id === active);
  const held = activeCard ?? cards.find(card => card.id === selected);

  function place(cardId: string, slotId: string) {
    const card = cards.find(card => card.id === cardId);
    const slot = slots.find(slot => slot.id === slotId);
    if (!card || card.group !== slot?.group || disabled) return;
    setSelected(undefined);
    onPlace(cardId, slotId);
  }

  return <DndContext id={id} sensors={sensors} collisionDetection={pointerWithin}
    onDragStart={({ active }) => { setSelected(undefined); setActive(String(active.id)); }}
    onDragCancel={() => setActive(undefined)}
    onDragEnd={({ active, over }) => { setActive(undefined); if (over) place(String(active.id), String(over.id)); }}>
    <div ref={table} className="field-table">
      <div className="field-slots">{slots.map(slot => <DropSlot key={slot.id} slot={slot}
        card={cards.find(card => card.id === slot.value)} canPlace={held?.group === slot.group} locked={disabled}
        place={() => { if (selected) place(selected, slot.id); }} clear={onClear && (() => onClear(slot.id))}/>)}</div>
      <p className="field-table-instruction" aria-live="polite">{held ? `${held.label} selected. Place it in a highlighted slot.` : "Drag a card into place, or select a card and then a slot."}</p>
      <div className="field-cards">{cards.map(card => <DraggableCard key={card.id} card={card} selected={selected === card.id}
        disabled={disabled} pick={keyboard => {
          const next = selected === card.id ? undefined : card.id;
          setSelected(next);
          if (keyboard && next) requestAnimationFrame(() => table.current?.querySelector<HTMLButtonElement>(".field-slot-action:enabled")?.focus());
        }}/>)}</div>
    </div>
    <DragOverlay dropAnimation={null}>{activeCard && <div className="field-card field-card-overlay"><CardFace card={activeCard}/></div>}</DragOverlay>
  </DndContext>;
}
