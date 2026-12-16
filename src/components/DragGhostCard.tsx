import { getCard } from '../engine/deck';
import type { DraggingState } from '../hooks/useCardDragDrop';
import { SuitIcon } from './SuitIcon';

export interface DragGhostCardProps {
  draggingState: DraggingState | null;
}

/**
 * Fixed-position, pointer-events-none card preview following the active
 * pointer drag coordinates. Renders a dark card back when `faceDown` is true.
 */
export function DragGhostCard({ draggingState }: DragGhostCardProps) {
  if (draggingState === null) {
    return null;
  }

  const card = draggingState.faceDown ? null : getCard(draggingState.cardIndex);
  const isBravo = card !== null && card.trucoRank >= 11;

  return (
    <div
      className="drag-ghost-card"
      data-facedown={draggingState.faceDown ? 'true' : 'false'}
      data-bravo={isBravo ? 'true' : 'false'}
      aria-hidden="true"
      style={{
        transform: `translate3d(${draggingState.x}px, ${draggingState.y}px, 0) translate(-50%, -72%) rotate(-2deg) scale(1.06)`,
      }}
    >
      {card === null ? (
        <span className="drag-ghost-back-emblem">✦</span>
      ) : (
        <>
          <span className="drag-ghost-num">{card.number}</span>
          <SuitIcon suit={card.suit} size={22} />
          {isBravo && <span className="drag-ghost-star">★</span>}
        </>
      )}
    </div>
  );
}
