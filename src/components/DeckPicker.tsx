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
import type { AssignmentTarget, CardIndex, HandState, Suit } from '../engine/types';
import { SuitIcon } from './SuitIcon';

interface DeckPickerProps {
  handState: HandState;
  activeTarget: AssignmentTarget | null;
  manualTarget: AssignmentTarget | null;
  selectedSuit: Suit;
  onSelectSuit: (suit: Suit) => void;
  onSetManualTarget: (target: AssignmentTarget | null) => void;
  onAssignCard: (cardIndex: CardIndex) => void;
  onRemoveCard: (cardIndex: CardIndex) => void;
  onUndoHand: () => void;
  canUndoHand: boolean;
  hideCards: boolean;
  isPeeking: boolean;
}

export function DeckPicker({
  handState,
  activeTarget,
  manualTarget,
  selectedSuit,
  onSelectSuit,
  onSetManualTarget,
  onAssignCard,
  onRemoveCard,
  onUndoHand,
  canUndoHand,
  hideCards,
  isPeeking,
}: DeckPickerProps) {

  const locationMap = getCardLocationMap(handState);
  const nextTurn = getNextTurn(handState);
  const maskMyHandInMatrix = hideCards && !isPeeking;

  const pickFirstEmptyHandSlot = (): AssignmentTarget => {
    const empty = handState.myHand.findIndex((c) => c === null);
    return { kind: 'myHand', slotIndex: (empty >= 0 ? empty : 0) as 0 | 1 | 2 };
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

  const countVisibleUsedInSuit = (suit: Suit): number => {
    let count = 0;
    for (const num of CARD_NUMBERS) {
      const loc = locationMap.get(findCardIndex(num, suit));
      if (loc === 'myTable' || loc === 'oppTable') {
        count++;
      } else if (loc === 'myHand' && !maskMyHandInMatrix) {
        count++;
      }
    }
    return count;
  };

  return (
    <div className="pad-root">
      {/* Compact Target + Undo Strip */}
      <div className="pad-target-strip">
        <div className="pad-target-label">
          <span>→</span>
          <strong>{formatAssignmentTarget(activeTarget)}</strong>
        </div>

        <div className="pad-target-controls">
          <button
            type="button"
            className="btn btn-xs"
            disabled={!canUndoHand}
            onClick={onUndoHand}
            title="Undo last card action"
          >
            Undo
          </button>

          <div className="segmented-group" role="group" aria-label="Target Mode">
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

      {/* Step 1 of 2-Tap Pad: 4 Full-Width Suit Tabs */}
      <div className="suit-tabs-grid" role="tablist" aria-label="Select Card Suit">
        {SUITS.map((suit) => {
          const isSelected = selectedSuit === suit;
          const usedCount = countVisibleUsedInSuit(suit);
          return (
            <button
              key={suit}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className="suit-tab-btn"
              data-suit={suit}
              onClick={() => onSelectSuit(suit)}
            >
              <SuitIcon suit={suit} size={18} />
              <span className="suit-tab-name">{SUIT_LABELS[suit]}</span>
              {usedCount > 0 && <span className="suit-tab-count">{usedCount}</span>}
            </button>
          );
        })}
      </div>

      {/* Step 2 of 2-Tap Pad: 5x2 Big Number Pad */}
      <div className="number-pad-grid" role="group" aria-label={`${SUIT_LABELS[selectedSuit]} cards`}>
        {CARD_NUMBERS.map((num) => {
          const idx = findCardIndex(num, selectedSuit);
          const loc = locationMap.get(idx);
          const isTableCard = loc === 'myTable' || loc === 'oppTable';
          const isVisibleMine = loc === 'myHand' && !maskMyHandInMatrix;
          const isMarkedUsed = isTableCard || isVisibleMine;
          const isBravo = CARD_TRUCO_RANK[idx]! >= 11;
          const card = getCard(idx);

          return (
            <button
              key={idx}
              type="button"
              className={`pad-card-btn ${isMarkedUsed ? 'pad-card-used' : ''}`.trim()}
              onClick={() => {
                if (isMarkedUsed) {
                  onRemoveCard(idx);
                } else {
                  onAssignCard(idx);
                }
              }}
              aria-label={`${card.fullName}${
                isTableCard
                  ? ' (on table, tap to remove)'
                  : isVisibleMine
                    ? ' (in my hand, tap to remove)'
                    : ''
              }`}
            >
              <span className="pad-card-num">{num}</span>
              <SuitIcon suit={selectedSuit} size={16} />
              {isBravo && !isMarkedUsed && (
                <span className="pad-bravo-star" aria-hidden="true">
                  ★
                </span>
              )}
              {isTableCard && (
                <span className="deck-tag deck-tag-table">
                  {loc === 'oppTable' ? 'Rival' : 'Table'}
                </span>
              )}
              {isVisibleMine && (
                <span className="deck-tag deck-tag-mine">Mine</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
