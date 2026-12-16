import { getCard } from '../engine/deck';
import {
  formatAssignmentTarget,
  getNextTurn,
  getResolvedWinnerWithCalls,
  getTrickWinners,
  getTrucoStakes,
} from '../engine/rules';
import type {
  AssignmentTarget,
  CardIndex,
  HandState,
  Player,
  ProbabilityReport,
} from '../engine/types';
import { PlayingCard } from './PlayingCard';

interface HandAndTableProps {
  handState: HandState;
  report: ProbabilityReport;
  activeTarget: AssignmentTarget | null;
  onSelectTarget: (target: AssignmentTarget) => void;
  onClearMyHandSlot: (slotIndex: 0 | 1 | 2) => void;
  onClearTrickSlot: (trickIndex: 0 | 1 | 2, player: Player) => void;
  onQuickPlayFromHand: (cardIndex: CardIndex) => void;
  hideCards: boolean;
  isPeeking: boolean;
  onPeekStart: () => void;
  onPeekEnd: () => void;
  showPrivateHand?: boolean;
  showPublicTable?: boolean;
  readOnlyPublic?: boolean;
  compactTable?: boolean;
}

const TRICK_NAMES = ['Primera', 'Segunda', 'Tercera'] as const;

export function HandAndTable({
  handState,
  report,
  activeTarget,
  onSelectTarget,
  onClearMyHandSlot,
  onClearTrickSlot,
  onQuickPlayFromHand,
  hideCards,
  isPeeking,
  onPeekStart,
  onPeekEnd,
  showPrivateHand = true,
  showPublicTable = true,
  readOnlyPublic = false,
  compactTable = false,
}: HandAndTableProps) {
  const trickWinners = getTrickWinners(handState);
  const nextTurn = getNextTurn(handState);
  const resolvedWinner = getResolvedWinnerWithCalls(handState);
  const trucoStakes = getTrucoStakes(handState.truco.level, handState.truco.status);

  const playedByMe = new Set<CardIndex>();
  for (const slot of handState.tricks) {
    if (slot.me !== null) playedByMe.add(slot.me);
  }

  const equityByCard = new Map<CardIndex, number>();
  for (const m of report.moveEquities) {
    equityByCard.set(m.cardIndex, m.winProb);
  }

  const hasAnyUnplayedInHand = handState.myHand.some(
    (c) => c !== null && !playedByMe.has(c)
  );

  const envidoDisplay =
    report.myEnvidoScore === null
      ? '—'
      : hideCards && !isPeeking && hasAnyUnplayedInHand
        ? '••'
        : String(report.myEnvidoScore);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {showPrivateHand && (
        <section className="panel-container" aria-label="My Hand">
          <div className="panel-card">
            <div className="section-head">
              <h2 className="section-title">My Hand (3 Cards)</h2>
              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                <span className="pill pill-gold">Envido: {envidoDisplay}</span>
                {nextTurn?.player === 'me' && resolvedWinner === null && (
                  <span className="pill pill-win">Your Turn</span>
                )}
              </div>
            </div>

            <div className="hand-slots-row">
              {([0, 1, 2] as const).map((slotIdx) => {
                const cardIdx = handState.myHand[slotIdx]!;
                const alreadyPlayed =
                  cardIdx !== null && playedByMe.has(cardIdx);
                const isFaceDown =
                  cardIdx !== null && hideCards && !isPeeking && !alreadyPlayed;
                const isTargeted =
                  activeTarget?.kind === 'myHand' &&
                  activeTarget.slotIndex === slotIdx;
                const canQuickPlay =
                  cardIdx !== null &&
                  !isFaceDown &&
                  !alreadyPlayed &&
                  nextTurn?.player === 'me' &&
                  resolvedWinner === null;
                const equity =
                  !isFaceDown && cardIdx !== null
                    ? (equityByCard.get(cardIdx) ?? null)
                    : null;

                return (
                  <div
                    key={slotIdx}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.28rem',
                    }}
                  >
                    <PlayingCard
                      cardIndex={cardIdx}
                      size="md"
                      faceDown={isFaceDown}
                      active={isTargeted}
                      emptyLabel={`Card #${slotIdx + 1}`}
                      equityPct={equity}
                      onPeekStart={isFaceDown ? onPeekStart : undefined}
                      onPeekEnd={isFaceDown ? onPeekEnd : undefined}
                      onClick={() => {
                        if (canQuickPlay && cardIdx !== null) {
                          onQuickPlayFromHand(cardIdx);
                        } else {
                          onSelectTarget({ kind: 'myHand', slotIndex: slotIdx });
                        }
                      }}
                      ariaLabel={
                        cardIdx === null
                          ? `Select My Hand slot ${slotIdx + 1}`
                          : isFaceDown
                            ? `Hidden card in slot ${slotIdx + 1} (hold to peek, tap to select slot)`
                            : canQuickPlay
                              ? `Play ${getCard(cardIdx).fullName} to table`
                              : getCard(cardIdx).fullName
                      }
                    />
                    {cardIdx !== null && (
                      <div style={{ display: 'flex', gap: '0.2rem', alignItems: 'center' }}>
                        {alreadyPlayed && (
                          <span className="pill" style={{ fontSize: '0.62rem', padding: '0.08rem 0.35rem' }}>
                            On Table
                          </span>
                        )}
                        <button
                          type="button"
                          className="btn"
                          style={{
                            minBlockSize: '26px',
                            minInlineSize: '26px',
                            padding: '0.08rem 0.38rem',
                            fontSize: '0.66rem',
                          }}
                          onClick={() => onClearMyHandSlot(slotIdx)}
                          aria-label={`Clear hand slot ${slotIdx + 1}`}
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {hideCards && hasAnyUnplayedInHand && (
              <button
                type="button"
                className="hold-peek-btn"
                data-peeking={isPeeking ? 'true' : 'false'}
                onPointerDown={onPeekStart}
                onPointerUp={onPeekEnd}
                onPointerLeave={onPeekEnd}
                onPointerCancel={onPeekEnd}
                onBlur={onPeekEnd}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    onPeekStart();
                  }
                }}
                onKeyUp={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    onPeekEnd();
                  }
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                {isPeeking
                  ? 'Peeking — Release to Mask Instantly'
                  : 'Hold to Peek Cards & Move Equities'}
              </button>
            )}

            {nextTurn?.player === 'me' &&
              !hideCards &&
              report.moveEquities.length > 0 && (
                <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
                  Tap any unplayed card above to play it onto{' '}
                  <strong>{TRICK_NAMES[nextTurn.trickIndex]}</strong>.
                </div>
              )}
          </div>
        </section>
      )}

      {showPublicTable && (
        <section className="panel-container" aria-label="Public Table Cards">
          <div className="panel-card">
            <div className="section-head">
              <h2 className="section-title">
                {readOnlyPublic ? 'Public Table' : 'Table (Primera · Segunda · Tercera)'}
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                <span className="pill">
                  Mano: {handState.mano === 'me' ? 'Yo' : 'Rival'}
                </span>
                <span className="pill pill-gold">
                  Truco:{' '}
                  {handState.truco.level === 'none'
                    ? '1 pt'
                    : `${handState.truco.level.replace('_', ' ').toUpperCase()} (${trucoStakes.activePoints} pts)`}
                </span>
                {handState.envido.level !== 'none' && (
                  <span className="pill">
                    Envido: {handState.envido.level.replace('_', ' ')} ({handState.envido.status})
                  </span>
                )}
              </div>
            </div>

            <div className="tricks-grid">
              {([0, 1, 2] as const).map((tIdx) => {
                const slot = handState.tricks[tIdx]!;
                const winner = trickWinners[tIdx];
                const isNextOpp =
                  nextTurn?.trickIndex === tIdx && nextTurn.player === 'opponent';
                const isNextMe =
                  nextTurn?.trickIndex === tIdx && nextTurn.player === 'me';

                const oppTargeted =
                  !readOnlyPublic &&
                  activeTarget?.kind === 'trick' &&
                  activeTarget.trickIndex === tIdx &&
                  activeTarget.player === 'opponent';
                const meTargeted =
                  !readOnlyPublic &&
                  activeTarget?.kind === 'trick' &&
                  activeTarget.trickIndex === tIdx &&
                  activeTarget.player === 'me';

                return (
                  <div key={tIdx} className="trick-col">
                    <span className="trick-label">{TRICK_NAMES[tIdx]}</span>

                    <PlayingCard
                      cardIndex={slot.opponent}
                      size={compactTable ? 'sm' : 'md'}
                      active={oppTargeted}
                      emptyLabel={isNextOpp ? 'Rival Turn' : 'Rival'}
                      onClick={
                        readOnlyPublic
                          ? undefined
                          : () => {
                              if (slot.opponent !== null) {
                                onClearTrickSlot(tIdx, 'opponent');
                              } else {
                                onSelectTarget({
                                  kind: 'trick',
                                  trickIndex: tIdx,
                                  player: 'opponent',
                                });
                              }
                            }
                      }
                      ariaLabel={
                        slot.opponent !== null
                          ? `${TRICK_NAMES[tIdx]} Rival: ${getCard(slot.opponent).fullName}${readOnlyPublic ? '' : ' (tap to clear)'}`
                          : `${TRICK_NAMES[tIdx]} Rival empty slot`
                      }
                    />

                    <span
                      className={`pill ${
                        winner === 'me'
                          ? 'pill-win'
                          : winner === 'opponent'
                            ? 'pill-loss'
                            : winner === 'parda'
                              ? 'pill-gold'
                              : ''
                      }`}
                      style={{ fontSize: '0.66rem' }}
                    >
                      {winner === 'me'
                        ? 'Yo Won'
                        : winner === 'opponent'
                          ? 'Rival Won'
                          : winner === 'parda'
                            ? 'Parda'
                            : isNextMe || isNextOpp
                              ? `Next: ${isNextMe ? 'Yo' : 'Rival'}`
                              : 'Pending'}
                    </span>

                    <PlayingCard
                      cardIndex={slot.me}
                      size={compactTable ? 'sm' : 'md'}
                      active={meTargeted}
                      emptyLabel={isNextMe ? 'My Turn' : 'Yo'}
                      onClick={
                        readOnlyPublic
                          ? undefined
                          : () => {
                              if (slot.me !== null) {
                                onClearTrickSlot(tIdx, 'me');
                              } else {
                                onSelectTarget({
                                  kind: 'trick',
                                  trickIndex: tIdx,
                                  player: 'me',
                                });
                              }
                            }
                      }
                      ariaLabel={
                        slot.me !== null
                          ? `${TRICK_NAMES[tIdx]} Yo: ${getCard(slot.me).fullName}${readOnlyPublic ? '' : ' (tap to clear)'}`
                          : `${TRICK_NAMES[tIdx]} Yo empty slot`
                      }
                    />
                  </div>
                );
              })}
            </div>

            {!readOnlyPublic && (
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                Active assignment target:{' '}
                <strong style={{ color: 'var(--gold)' }}>
                  {formatAssignmentTarget(activeTarget)}
                </strong>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
