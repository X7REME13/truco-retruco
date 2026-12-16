import { CARD_NUMBERS, SUITS, SUIT_LABELS, findCardIndex, getCard } from '../engine/deck';
import { getCardLocationMap } from '../engine/handState';
import { formatAssignmentTarget, getNextTurn } from '../engine/rules';
import type { AssignmentTarget, CardIndex, HandState } from '../engine/types';
import { SuitIcon } from './SuitIcon';

interface DeckPickerProps {
  handState: HandState;
  activeTarget: AssignmentTarget | null;
  manualTarget: AssignmentTarget | null;
  onSetManualTarget: (target: AssignmentTarget | null) => void;
  onAssignCard: (cardIndex: CardIndex) => void;
  onRemoveCard: (cardIndex: CardIndex) => void;
  hideCards: boolean;
  isPeeking: boolean;
}

export function DeckPicker({
  handState,
  activeTarget,
  manualTarget,
  onSetManualTarget,
  onAssignCard,
  onRemoveCard,
  hideCards,
  isPeeking,
}: DeckPickerProps) {
  const locationMap = getCardLocationMap(handState);
  const nextTurn = getNextTurn(handState);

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

  const maskMyHandInMatrix = hideCards && !isPeeking;

  return (
    <section className="panel-container" aria-label="40-Card Spanish Deck Picker">
      <div className="panel-card">
        <div className="deck-toolbar">
          <h2 className="section-title">Spanish Deck (40)</h2>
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
              My Hand
            </button>
            <button
              type="button"
              className="btn-seg"
              aria-pressed={
                manualTarget?.kind === 'trick' && manualTarget.player === 'me'
              }
              onClick={() => onSetManualTarget(pickTrickTarget('me'))}
            >
              Table Yo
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
              Table Rival
            </button>
          </div>
        </div>

        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
          Target:{' '}
          <strong style={{ color: 'var(--gold)' }}>
            {formatAssignmentTarget(activeTarget)}
          </strong>
          {maskMyHandInMatrix && (
            <span style={{ color: 'var(--text-muted)', marginInlineStart: '0.45rem' }}>
              (Unplayed hand cards masked in grid)
            </span>
          )}
        </div>

        <div className="deck-matrix-scroll" role="region" aria-label="Spanish cards grid" tabIndex={0}>
          {SUITS.map((suit) => (
            <div key={suit} className="deck-suit-row">
              <div className="deck-suit-name">
                <SuitIcon suit={suit} size={15} />
                <span>{SUIT_LABELS[suit]}</span>
              </div>

              {CARD_NUMBERS.map((num) => {
                const idx = findCardIndex(num, suit);
                const loc = locationMap.get(idx);
                const isTableCard = loc === 'myTable' || loc === 'oppTable';
                const isVisibleMine = loc === 'myHand' && !maskMyHandInMatrix;
                const isMarkedUsed = isTableCard || isVisibleMine;

                const card = getCard(idx);

                return (
                  <div key={idx} className="deck-cell-wrap">
                    <button
                      type="button"
                      className={`playing-card ${isMarkedUsed ? 'deck-card-used' : ''}`.trim()}
                      data-size="sm"
                      data-facedown="false"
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
                      <span className="playing-card-num">{num}</span>
                      <SuitIcon suit={suit} size={13} />
                    </button>

                    {isTableCard && (
                      <span className="deck-tag deck-tag-table">
                        {loc === 'oppTable' ? 'Rival' : 'Table'}
                      </span>
                    )}
                    {isVisibleMine && (
                      <span className="deck-tag deck-tag-mine">Mine</span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
