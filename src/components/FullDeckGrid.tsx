import type React from 'react';
import { useRef } from 'react';
import {
  CARD_NUMBERS,
  CARD_TRUCO_RANK,
  SUITS,
  SUIT_LABELS,
  findCardIndex,
  getCard,
} from '../engine/deck';
import { getCardLocationMap } from '../engine/handState';
import { formatAssignmentTarget, getNextTurn } from '../engine/rules';
import type { AssignmentTarget, CardIndex, HandState } from '../engine/types';
import { SuitIcon } from './SuitIcon';

export interface FullDeckGridProps {
  handState: HandState;
  activeTarget: AssignmentTarget | null;
  manualTarget: AssignmentTarget | null;
  onSetManualTarget: (target: AssignmentTarget | null) => void;
  onAssignCard: (cardIndex: CardIndex) => void;
  onRemoveCard: (cardIndex: CardIndex) => void;
  onStartCardDrag: (
    cardIndex: CardIndex,
    e: React.PointerEvent,
    onTap: () => void
  ) => void;
  onUndoHand: () => void;
  canUndoHand: boolean;
  hideCards: boolean;
  isPeeking: boolean;
}

/**
 * Full 40-card Spanish deck matrix (4 suits × 10 numbers) rendered all at once.
 * Fits cleanly across a 360px phone screen with zero horizontal overflow.
 * Cards use `touch-action: none` so sliding upward into My Hand or Table slots
 * works smoothly on touchscreens while quick taps assign or remove immediately.
 */
export function FullDeckGrid({
  handState,
  activeTarget,
  manualTarget,
  onSetManualTarget,
  onAssignCard,
  onRemoveCard,
  onStartCardDrag,
  onUndoHand,
  canUndoHand,
  hideCards,
  isPeeking,
}: FullDeckGridProps) {
  const usedPointerCardRef = useRef<CardIndex | null>(null);

  const locationMap = getCardLocationMap(handState);
  const nextTurn = getNextTurn(handState);
  const maskMyHandInMatrix = hideCards && !isPeeking;

  const pickFirstEmptyHandSlot = (): AssignmentTarget => {
    const empty = handState.myHand.findIndex((c) => c === null);
    return {
      kind: 'myHand',
      slotIndex: (empty >= 0 ? empty : 0) as 0 | 1 | 2,
    };
  };

  const pickTrickTarget = (player: 'me' | 'opponent'): AssignmentTarget => {
    if (nextTurn) {
      return { kind: 'trick', trickIndex: nextTurn.trickIndex, player };
    }
    const open = handState.tricks.findIndex((s) => s[player] === null);
    return {
      kind: 'trick',
      trickIndex: (open >= 0 ? open : 0) as 0 | 1 | 2,
      player,
    };
  };

  return (
    <section
      className="panel-container"
      aria-label="Full 40-Card Spanish Deck"
    >
      <div className="panel-card deck-grid-panel">
        {/* Compact Target + Undo Top Bar */}
        <div className="deck-topbar">
          <div className="deck-target-readout">
            <span className="deck-target-arrow" aria-hidden="true">
              →
            </span>
            <strong className="deck-target-text">
              {formatAssignmentTarget(activeTarget)}
            </strong>
          </div>

          <div className="deck-topbar-controls">
            <button
              type="button"
              className="btn btn-xs deck-undo-btn"
              disabled={!canUndoHand}
              onClick={onUndoHand}
              title="Undo last card action"
            >
              Undo
            </button>

            <div
              className="segmented-group"
              role="group"
              aria-label="Target Mode"
            >
              <button
                type="button"
                className="btn-seg"
                aria-pressed={manualTarget === null}
                onClick={() => onSetManualTarget(null)}
              >
                Auto
              </button>
              <button
                type="button"
                className="btn-seg"
                aria-pressed={manualTarget?.kind === 'myHand'}
                onClick={() => onSetManualTarget(pickFirstEmptyHandSlot())}
              >
                Hand
              </button>
              <button
                type="button"
                className="btn-seg"
                aria-pressed={
                  manualTarget?.kind === 'trick' && manualTarget.player === 'me'
                }
                onClick={() => onSetManualTarget(pickTrickTarget('me'))}
              >
                Yo
              </button>
              <button
                type="button"
                className="btn-seg"
                aria-pressed={
                  manualTarget?.kind === 'trick' &&
                  manualTarget.player === 'opponent'
                }
                onClick={() => onSetManualTarget(pickTrickTarget('opponent'))}
              >
                Rival
              </button>
            </div>
          </div>
        </div>

        {/* All 40 Spanish Cards: 4 suits × 10 numbers */}
        <div
          className="deck-matrix"
          role="grid"
          aria-label="Spanish 40-card deck (tap to assign or drag upward)"
        >
          {SUITS.map((suit) => (
            <div key={suit} className="deck-suit-row" role="row">
              <div
                className="deck-suit-cell"
                role="rowheader"
                aria-label={SUIT_LABELS[suit]}
                title={SUIT_LABELS[suit]}
              >
                <SuitIcon suit={suit} size={15} />
              </div>

              {CARD_NUMBERS.map((num) => {
                const idx = findCardIndex(num, suit);
                const loc = locationMap.get(idx);
                const isTableCard = loc === 'myTable' || loc === 'oppTable';
                const isVisibleMine = loc === 'myHand' && !maskMyHandInMatrix;
                const isMarkedUsed = isTableCard || isVisibleMine;
                const isBravo = CARD_TRUCO_RANK[idx]! >= 11;
                const card = getCard(idx);

                const handleTap = () => {
                  if (isMarkedUsed) {
                    onRemoveCard(idx);
                  } else {
                    onAssignCard(idx);
                  }
                };

                return (
                  <button
                    key={idx}
                    type="button"
                    role="gridcell"
                    draggable={false}
                    className="deck-card-tile"
                    data-suit={suit}
                    data-used={isMarkedUsed ? 'true' : 'false'}
                    data-bravo={isBravo && !isMarkedUsed ? 'true' : 'false'}
                    onPointerDown={(e) => {
                      if (e.pointerType === 'mouse' && e.button !== 0) {
                        return;
                      }
                      usedPointerCardRef.current = idx;
                      onStartCardDrag(idx, e, handleTap);
                    }}
                    onKeyDown={(e) => {
                      if (
                        (e.key === 'Enter' || e.key === ' ') &&
                        usedPointerCardRef.current === idx
                      ) {
                        usedPointerCardRef.current = null;
                      }
                    }}
                    onClick={() => {
                      if (usedPointerCardRef.current === idx) {
                        usedPointerCardRef.current = null;
                        return;
                      }
                      handleTap();
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                    aria-label={`${card.fullName}${
                      isTableCard
                        ? ' (on table, tap to remove)'
                        : isVisibleMine
                          ? ' (in my hand, tap to remove)'
                          : ''
                    }`}
                  >
                    <span className="deck-tile-num">{num}</span>
                    <SuitIcon suit={suit} size={11} />

                    {isBravo && !isMarkedUsed && (
                      <span className="deck-tile-star" aria-hidden="true">
                        ★
                      </span>
                    )}

                    {isTableCard && (
                      <span
                        className={`deck-tile-tag ${
                          loc === 'oppTable'
                            ? 'deck-tile-tag-rival'
                            : 'deck-tile-tag-yo'
                        }`}
                      >
                        {loc === 'oppTable' ? 'Rival' : 'Yo'}
                      </span>
                    )}

                    {isVisibleMine && (
                      <span className="deck-tile-tag deck-tile-tag-mine">
                        Mine
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
