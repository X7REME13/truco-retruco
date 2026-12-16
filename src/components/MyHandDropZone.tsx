import type React from 'react';
import { useRef } from 'react';
import { getCard } from '../engine/deck';
import { getNextTurn, getResolvedWinnerWithCalls } from '../engine/rules';
import type {
  AssignmentTarget,
  CardIndex,
  HandState,
  ProbabilityReport,
} from '../engine/types';
import { SuitIcon } from './SuitIcon';

export interface MyHandDropZoneProps {
  handState: HandState;
  report: ProbabilityReport;
  activeTarget: AssignmentTarget | null;
  hoveredDropTarget: AssignmentTarget | null;
  onSelectTarget: (target: AssignmentTarget) => void;
  onClearMyHandSlot: (slotIndex: 0 | 1 | 2) => void;
  onQuickPlayFromHand: (cardIndex: CardIndex) => void;
  onStartCardDrag: (
    cardIndex: CardIndex,
    faceDown: boolean,
    e: React.PointerEvent,
    onTap: () => void
  ) => void;
  hideCards: boolean;
  isPeeking: boolean;
  onPeekStart: () => void;
  onPeekEnd: () => void;
  onTimedPeek: () => void;
}

const HAND_SLOTS: readonly (0 | 1 | 2)[] = [0, 1, 2];

/**
 * Displays the user's 3-card hand as prominent drop-zone slots (#1, #2, #3)
 * with Envido score badge, per-card equity %, face-down privacy masking,
 * Peek 3s (hold + tap), quick-play tap, and upward pointer drag to table slots.
 */
export function MyHandDropZone({
  handState,
  report,
  activeTarget,
  hoveredDropTarget,
  onSelectTarget,
  onClearMyHandSlot,
  onQuickPlayFromHand,
  onStartCardDrag,
  hideCards,
  isPeeking,
  onPeekStart,
  onPeekEnd,
  onTimedPeek,
}: MyHandDropZoneProps) {
  const usedPointerSlotRef = useRef<0 | 1 | 2 | null>(null);

  const nextTurn = getNextTurn(handState);
  const resolvedWinner = getResolvedWinnerWithCalls(handState);

  const playedByMe = new Set<CardIndex>();
  for (const slot of handState.tricks) {
    if (slot.me !== null) {
      playedByMe.add(slot.me);
    }
  }

  const equityByCard = new Map<CardIndex, number>();
  for (const move of report.moveEquities) {
    equityByCard.set(move.cardIndex, move.winProb);
  }

  const hasAnyUnplayed = handState.myHand.some(
    (c) => c !== null && !playedByMe.has(c)
  );
  const isMasked = hideCards && !isPeeking;
  const envidoDisplay =
    report.myEnvidoScore === null
      ? '—'
      : isMasked && hasAnyUnplayed
        ? '••'
        : String(report.myEnvidoScore);

  const isMyTurn = nextTurn?.player === 'me' && resolvedWinner === null;

  return (
    <section
      className="panel-container"
      aria-label="My Hand Slots"
    >
      <div className="panel-card myhand-panel">
        <div className="myhand-header">
          <div className="myhand-title-group">
            <span className="section-title">My Hand</span>
            <span className="myhand-hint">
              {isMyTurn
                ? 'Your turn — tap or drag up'
                : hasAnyUnplayed
                  ? 'Drag up to Table'
                  : 'Tap or drop cards'}
            </span>
          </div>

          <div className="myhand-header-actions">
            <span
              className="pill pill-gold myhand-envido-pill"
              title="Your Envido points"
            >
              Envido: {envidoDisplay}
            </span>

            {hideCards && (
              <button
                type="button"
                className={`btn btn-xs ${isPeeking ? 'btn-gold' : 'btn-peek'}`}
                onPointerDown={onPeekStart}
                onPointerUp={onPeekEnd}
                onPointerLeave={onPeekEnd}
                onPointerCancel={onPeekEnd}
                onClick={onTimedPeek}
                onContextMenu={(e) => e.preventDefault()}
                style={{ touchAction: 'none' }}
              >
                {isPeeking ? 'Peeking…' : 'Peek 3s'}
              </button>
            )}
          </div>
        </div>

        <div className="myhand-slots-grid">
          {HAND_SLOTS.map((slotIdx) => {
            const cardIdx = handState.myHand[slotIdx] ?? null;
            const alreadyPlayed = cardIdx !== null && playedByMe.has(cardIdx);
            const isFaceDown = cardIdx !== null && isMasked && !alreadyPlayed;
            const isTargeted =
              activeTarget?.kind === 'myHand' &&
              activeTarget.slotIndex === slotIdx;
            const isHovered =
              hoveredDropTarget?.kind === 'myHand' &&
              hoveredDropTarget.slotIndex === slotIdx;
            const canQuickPlay =
              cardIdx !== null &&
              !isFaceDown &&
              !alreadyPlayed &&
              isMyTurn;
            const eq =
              !isFaceDown && cardIdx !== null
                ? (equityByCard.get(cardIdx) ?? null)
                : null;
            const card = cardIdx !== null ? getCard(cardIdx) : null;
            const isBravo = card !== null && card.trucoRank >= 11;

            const handleTap = () => {
              if (canQuickPlay && cardIdx !== null) {
                onQuickPlayFromHand(cardIdx);
              } else {
                onSelectTarget({ kind: 'myHand', slotIndex: slotIdx });
              }
            };

            return (
              <div
                key={slotIdx}
                className="myhand-slot-wrap"
                data-drop-zone="myHand"
                data-slot-index={slotIdx}
                data-drop-hover={isHovered ? 'true' : undefined}
              >
                <button
                  type="button"
                  draggable={false}
                  className={`myhand-card-btn ${
                    alreadyPlayed ? 'myhand-card-played' : ''
                  } ${card !== null ? 'myhand-card-draggable' : ''}`.trim()}
                  data-empty={card === null ? 'true' : 'false'}
                  data-facedown={isFaceDown ? 'true' : 'false'}
                  data-active={isTargeted ? 'true' : 'false'}
                  data-quickplay={canQuickPlay ? 'true' : 'false'}
                  data-bravo={!isFaceDown && isBravo ? 'true' : 'false'}
                  onPointerDown={
                    cardIdx !== null
                      ? (e) => {
                          if (e.pointerType === 'mouse' && e.button !== 0) {
                            return;
                          }
                          usedPointerSlotRef.current = slotIdx;
                          onStartCardDrag(cardIdx, isFaceDown, e, handleTap);
                        }
                      : undefined
                  }
                  onKeyDown={(e) => {
                    if (
                      (e.key === 'Enter' || e.key === ' ') &&
                      usedPointerSlotRef.current === slotIdx
                    ) {
                      usedPointerSlotRef.current = null;
                    }
                  }}
                  onClick={() => {
                    if (
                      cardIdx !== null &&
                      usedPointerSlotRef.current === slotIdx
                    ) {
                      usedPointerSlotRef.current = null;
                      return;
                    }
                    handleTap();
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label={
                    card === null
                      ? `Select My Hand slot ${slotIdx + 1}`
                      : isFaceDown
                        ? `Hidden card in slot #${slotIdx + 1} (drag to table or tap to target)`
                        : canQuickPlay
                          ? `Play ${card.fullName} from slot #${slotIdx + 1}`
                          : `${card.fullName} in slot #${slotIdx + 1}`
                  }
                >
                  <span className="myhand-slot-badge">#{slotIdx + 1}</span>

                  {card === null ? (
                    <span className="myhand-empty-copy">Drop / Tap</span>
                  ) : isFaceDown ? (
                    <span className="myhand-back-emblem" aria-hidden="true">
                      ✦
                    </span>
                  ) : (
                    <>
                      <div className="myhand-card-face">
                        <span className="myhand-card-num">{card.number}</span>
                        <SuitIcon suit={card.suit} size={18} />
                      </div>
                      {isBravo && !alreadyPlayed && (
                        <span className="myhand-bravo-star" aria-hidden="true">
                          ★
                        </span>
                      )}
                      {alreadyPlayed && (
                        <span className="myhand-played-tag">Played</span>
                      )}
                      {canQuickPlay && (
                        <span className="myhand-play-cue">Play</span>
                      )}
                    </>
                  )}
                </button>

                {eq !== null && !alreadyPlayed && (
                  <span
                    className="myhand-eq-badge"
                    title={`Estimated win probability playing ${card?.fullName ?? 'this card'}`}
                  >
                    {Math.round(eq * 100)}%
                  </span>
                )}

                {card !== null && (
                  <button
                    type="button"
                    className="myhand-clear-x"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => onClearMyHandSlot(slotIdx)}
                    aria-label={`Clear hand slot ${slotIdx + 1}`}
                    title={`Clear slot #${slotIdx + 1}`}
                  >
                    ×
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
