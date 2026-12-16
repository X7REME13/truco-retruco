import { getCard } from '../engine/deck';
import {
  getNextTurn,
  getResolvedWinnerWithCalls,
  getTrickLeader,
  getTrickWinners,
  getTrucoStakes,
} from '../engine/rules';
import type {
  AssignmentTarget,
  CardIndex,
  HandState,
  Player,
  TrickWinner,
} from '../engine/types';
import { SuitIcon } from './SuitIcon';

export interface TableBoardProps {
  handState: HandState;
  activeTarget: AssignmentTarget | null;
  hoveredDropTarget: AssignmentTarget | null;
  onSelectTarget: (target: AssignmentTarget) => void;
  onClearTrickSlot: (trickIndex: 0 | 1 | 2, player: Player) => void;
  readOnlyPublic?: boolean;
  compact?: boolean;
}

const TRICK_NAMES: readonly ['Primera', 'Segunda', 'Tercera'] = [
  'Primera',
  'Segunda',
  'Tercera',
];

function getMiddlePillInfo(
  winner: TrickWinner | null,
  isNextTrick: boolean,
  isHandResolved: boolean
): { label: string; tone: 'me' | 'opponent' | 'parda' | 'next' | 'done' | 'open' } {
  if (winner === 'me') return { label: 'Yo Won', tone: 'me' };
  if (winner === 'opponent') return { label: 'Rival Won', tone: 'opponent' };
  if (winner === 'parda') return { label: 'Parda', tone: 'parda' };
  if (isHandResolved) return { label: 'Decided', tone: 'done' };
  if (isNextTrick) return { label: 'Next Turn', tone: 'next' };
  return { label: 'Waiting', tone: 'open' };
}

/**
 * Visual 3-column Argentine card-table felt board (Primera, Segunda, Tercera).
 * Displays Rival cards on top, the trick result pill in the middle, and Yo cards
 * on the bottom. Exposes the data-drop-zone="trick" DOM contract so dragged cards
 * from FullDeckGrid or MyHandDropZone can drop directly onto interactive slots.
 */
export function TableBoard({
  handState,
  activeTarget,
  hoveredDropTarget,
  onSelectTarget,
  onClearTrickSlot,
  readOnlyPublic = false,
  compact = false,
}: TableBoardProps) {
  const trickWinners = getTrickWinners(handState);
  const nextTurn = getNextTurn(handState);
  const resolvedWinner = getResolvedWinnerWithCalls(handState);
  const trucoStakes = getTrucoStakes(handState.truco.level, handState.truco.status);

  const renderSlot = (
    tIdx: 0 | 1 | 2,
    player: Player,
    cardIdx: CardIndex | null,
    trickWinner: TrickWinner | null
  ) => {
    const card = cardIdx !== null ? getCard(cardIdx) : null;
    const isNext =
      resolvedWinner === null &&
      nextTurn?.trickIndex === tIdx &&
      nextTurn.player === player;

    const isSlotWinner =
      (trickWinner === 'me' && player === 'me') ||
      (trickWinner === 'opponent' && player === 'opponent');
    const isParda = trickWinner === 'parda' && card !== null;

    if (readOnlyPublic) {
      return (
        <div
          className={`table-slot table-slot-static ${
            compact ? 'table-slot-compact' : ''
          }`}
          data-filled={card !== null ? 'true' : 'false'}
          data-next={isNext ? 'true' : 'false'}
          data-slot-winner={isSlotWinner ? 'true' : 'false'}
          data-parda={isParda ? 'true' : 'false'}
        >
          {card ? (
            <div className="table-played-card">
              <span className="table-card-corner">{card.number}</span>
              <SuitIcon suit={card.suit} size={compact ? 15 : 19} />
              <span className="table-card-num-sub">{card.shortLabel}</span>
            </div>
          ) : (
            <span className="table-slot-placeholder">
              {player === 'opponent' ? 'Rival' : 'Yo'}
              {isNext ? ' •' : ''}
            </span>
          )}
        </div>
      );
    }

    const isTargeted =
      activeTarget?.kind === 'trick' &&
      activeTarget.trickIndex === tIdx &&
      activeTarget.player === player;

    const isDropHovered =
      hoveredDropTarget?.kind === 'trick' &&
      hoveredDropTarget.trickIndex === tIdx &&
      hoveredDropTarget.player === player;

    const whoLabel = player === 'opponent' ? 'Rival' : 'Yo';

    return (
      <button
        type="button"
        className={`table-slot table-slot-interactive ${
          compact ? 'table-slot-compact' : ''
        }`}
        data-drop-zone="trick"
        data-trick-index={tIdx}
        data-player={player}
        data-drop-hover={isDropHovered ? 'true' : 'false'}
        data-filled={card !== null ? 'true' : 'false'}
        data-active={isTargeted ? 'true' : 'false'}
        data-next={isNext ? 'true' : 'false'}
        data-slot-winner={isSlotWinner ? 'true' : 'false'}
        data-parda={isParda ? 'true' : 'false'}
        onClick={() => {
          if (cardIdx !== null) {
            onClearTrickSlot(tIdx, player);
          } else {
            onSelectTarget({ kind: 'trick', trickIndex: tIdx, player });
          }
        }}
        aria-label={
          card
            ? `${TRICK_NAMES[tIdx]} ${whoLabel}: ${card.fullName} (tap to clear or drop card to replace)`
            : `Target ${TRICK_NAMES[tIdx]} ${whoLabel} slot`
        }
        title={
          card
            ? `${card.fullName} — tap to clear or drop a card to replace`
            : `Drop a card here or tap to target ${TRICK_NAMES[tIdx]} (${whoLabel})`
        }
      >
        {card ? (
          <div className="table-played-card">
            <span className="table-card-corner">{card.number}</span>
            <SuitIcon suit={card.suit} size={compact ? 15 : 20} />
            <span className="table-card-num-sub">{card.shortLabel}</span>
            <span className="table-slot-clear-badge" aria-hidden="true">
              ×
            </span>
          </div>
        ) : (
          <span className="table-slot-placeholder">
            <span>{whoLabel}</span>
            {isDropHovered ? (
              <span className="table-slot-hint">Drop</span>
            ) : isNext ? (
              <span className="table-slot-turn-dot" aria-hidden="true" />
            ) : null}
          </span>
        )}
      </button>
    );
  };

  const headerStatusText = resolvedWinner
    ? `${resolvedWinner === 'me' ? 'Yo' : 'Rival'} won hand`
    : nextTurn
      ? `Turn: ${TRICK_NAMES[nextTurn.trickIndex]} · ${
          nextTurn.player === 'me' ? 'Yo' : 'Rival'
        }`
      : 'Table ready';

  return (
    <section
      className="panel-container"
      aria-label={readOnlyPublic ? 'Public Table Tricks' : 'Table Tricks Board'}
    >
      <div
        className={`panel-card table-board-card ${
          compact ? 'table-board-compact' : ''
        }`}
      >
        <div className="section-head">
          <div className="table-board-heading">
            <h2 className="section-title">
              {readOnlyPublic ? 'Public Table' : 'Table Tricks'}
            </h2>
            <span className="pill">
              Mano: {handState.mano === 'me' ? 'Yo' : 'Rival'}
            </span>
          </div>

          <div className="table-board-badges">
            {readOnlyPublic ? (
              <span className="pill pill-gold">
                Truco {trucoStakes.activePoints}{' '}
                {trucoStakes.activePoints === 1 ? 'pt' : 'pts'}
              </span>
            ) : (
              <span
                className={`pill ${
                  resolvedWinner === 'me'
                    ? 'pill-win'
                    : resolvedWinner === 'opponent'
                      ? 'pill-loss'
                      : nextTurn
                        ? 'pill-gold'
                        : ''
                }`}
              >
                {headerStatusText}
              </span>
            )}
          </div>
        </div>

        <div className="table-felt-grid">
          {([0, 1, 2] as const).map((tIdx) => {
            const slot = handState.tricks[tIdx]!;
            const winner = trickWinners[tIdx] ?? null;
            const leader = getTrickLeader(tIdx, trickWinners, handState.mano);
            const isNextTrick =
              resolvedWinner === null && nextTurn?.trickIndex === tIdx;
            const middlePill = getMiddlePillInfo(
              winner,
              isNextTrick,
              resolvedWinner !== null
            );

            return (
              <div
                key={tIdx}
                className="table-trick-col"
                data-winner={winner ?? 'none'}
                data-next-trick={isNextTrick ? 'true' : 'false'}
              >
                <div className="table-trick-hdr">
                  <span className="table-trick-name">{TRICK_NAMES[tIdx]}</span>
                  {!compact && (
                    <span className="table-trick-lead">
                      {leader === 'me' ? 'Yo leads' : 'Rival leads'}
                    </span>
                  )}
                </div>

                {renderSlot(tIdx, 'opponent', slot.opponent, winner)}

                <div
                  className="table-result-pill"
                  data-pill={middlePill.tone}
                >
                  {middlePill.label}
                </div>

                {renderSlot(tIdx, 'me', slot.me, winner)}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
