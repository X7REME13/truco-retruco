import { SUIT_SHORT, getCard } from '../engine/deck';
import {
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
  ScoreboardState,
} from '../engine/types';
import { SuitIcon } from './SuitIcon';

interface GlanceBarProps {
  handState: HandState;
  scoreboard: ScoreboardState;
  report: ProbabilityReport;
  activeTarget: AssignmentTarget | null;
  onSelectTarget: (target: AssignmentTarget) => void;
  onClearMyHandSlot: (slotIndex: 0 | 1 | 2) => void;
  onClearTrickSlot: (trickIndex: 0 | 1 | 2, player: Player) => void;
  onQuickPlayFromHand: (cardIndex: CardIndex) => void;
  onToggleProfile: () => void;
  onAwardTrucoAndNext: (winner: Player, pts: number) => void;
  stealthHud: boolean;
  onToggleStealthHud: () => void;
  hideCards: boolean;
  isPeeking: boolean;
  onPeekStart: () => void;
  onPeekEnd: () => void;
  onTimedPeek: () => void;
  showPrivateHand?: boolean;
  showPublicTable?: boolean;
  readOnlyPublic?: boolean;
}

const TRICK_SHORT = ['1ª', '2ª', '3ª'] as const;

export function GlanceBar({
  handState,
  scoreboard,
  report,
  activeTarget,
  onSelectTarget,
  onClearMyHandSlot,
  onClearTrickSlot,
  onQuickPlayFromHand,
  onToggleProfile,
  onAwardTrucoAndNext,
  stealthHud,
  onToggleStealthHud,
  hideCards,
  isPeeking,
  onPeekStart,
  onPeekEnd,
  onTimedPeek,
  showPrivateHand = true,
  showPublicTable = true,
  readOnlyPublic = false,
}: GlanceBarProps) {
  const mePct = report.trucoWinProb * 100;
  const oppPct = (1 - report.trucoWinProb) * 100;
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

  const hasAnyUnplayed = handState.myHand.some(
    (c) => c !== null && !playedByMe.has(c)
  );
  const envidoDisplay =
    report.myEnvidoScore === null
      ? '—'
      : hideCards && !isPeeking && hasAnyUnplayed
        ? '••'
        : String(report.myEnvidoScore);

  return (
    <section className="panel-container" aria-label="Live Hand Glance Dashboard">
      <div className={readOnlyPublic ? 'panel-card glance-card-public' : 'panel-card glance-card'}>
        {/* Top live probability + Mentiroso + score strip (hidden in readOnlyPublic) */}
        {!readOnlyPublic && (
          <>
            {stealthHud ? (
              <div className="stealth-hud">
                <div className="stealth-metrics">
                  <span>
                    T <strong>{Math.round(mePct)}%</strong>
                  </span>
                  <span>
                    E{' '}
                    <strong>
                      {report.envidoWinProb !== null
                        ? `${Math.round(report.envidoWinProb * 100)}%`
                        : '—'}
                    </strong>
                  </span>
                  <span>
                    Pts <strong>{scoreboard.me}-{scoreboard.opponent}</strong>
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-xs"
                    onClick={onToggleProfile}
                  >
                    {handState.opponentProfile === 'honest' ? 'NM' : 'M'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-xs"
                    onClick={onToggleStealthHud}
                  >
                    Full
                  </button>
                </div>
              </div>
            ) : (
              <div className="glance-prob-block">
                <div className="glance-prob-top">
                  <div className="glance-prob-figures">
                    <span className="glance-pct-me">{mePct.toFixed(0)}%</span>
                    <span className="glance-vs">vs</span>
                    <span className="glance-pct-opp">{oppPct.toFixed(0)}%</span>
                  </div>

                  <div className="glance-pills">
                    <span className="pill" title="Envido win probability">
                      Env {report.envidoWinProb !== null ? `${Math.round(report.envidoWinProb * 100)}%` : '—'}
                    </span>

                    <button
                      type="button"
                      className={`btn btn-xs ${
                        handState.opponentProfile === 'bluffer'
                          ? 'btn-bluff-pill'
                          : 'btn-honest-pill'
                      }`}
                      onClick={onToggleProfile}
                      title="Tap to toggle Mentiroso / No Mentiroso"
                    >
                      {handState.opponentProfile === 'honest'
                        ? 'No Mentiroso'
                        : 'Mentiroso'}
                    </button>

                    <span className="pill pill-gold" title="Match score">
                      {scoreboard.me}–{scoreboard.opponent}
                    </span>
                  </div>
                </div>

                <div
                  className="prob-bar-track prob-bar-slim"
                  role="progressbar"
                  aria-valuenow={Math.round(mePct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Truco win probability"
                >
                  <div className="prob-bar-fill" style={{ inlineSize: `${mePct}%` }} />
                </div>
              </div>
            )}

            {(report.advice.action === 'QUIERO' ||
              report.advice.action === 'NO_QUIERO' ||
              report.handResolvedWinner !== null ||
              report.evidenceConflict) && (
              <div
                className="glance-advice-strip"
                data-action={
                  report.evidenceConflict ? 'NO_QUIERO' : report.advice.action
                }
              >
                <span>
                  {report.evidenceConflict
                    ? 'Envido conflict — using card-only prior.'
                    : report.advice.summary}
                </span>
                {report.handResolvedWinner !== null && (
                  <button
                    type="button"
                    className="btn btn-xs btn-gold"
                    onClick={() =>
                      onAwardTrucoAndNext(
                        report.handResolvedWinner!,
                        trucoStakes.activePoints
                      )
                    }
                  >
                    +{trucoStakes.activePoints}{' '}
                    {report.handResolvedWinner === 'me' ? 'Yo' : 'Rival'} &amp; Next
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {/* Public table header when rendered inside Foldable Public Pane */}
        {readOnlyPublic && (
          <div className="section-head">
            <span className="section-title">Public Table</span>
            <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
              <span className="pill">
                Mano: {handState.mano === 'me' ? 'Yo' : 'Rival'}
              </span>
              <span className="pill pill-gold">
                Truco {trucoStakes.activePoints} pts
              </span>
            </div>
          </div>
        )}

        {/* Compact Hand + 3-Trick Strip */}
        <div
          className={
            showPrivateHand && showPublicTable
              ? 'glance-cards-split'
              : 'glance-cards-single'
          }
        >
          {showPrivateHand && (
            <div className="glance-hand-col">
              <div className="glance-subhead">
                <span>My Hand</span>
                <div style={{ display: 'flex', gap: '0.28rem', alignItems: 'center' }}>
                  <span className="pill pill-gold" style={{ fontSize: '0.68rem', padding: '0.08rem 0.38rem' }}>
                    Env: {envidoDisplay}
                  </span>
                  {hideCards && hasAnyUnplayed && (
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

              <div className="mini-hand-row">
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
                  const eq =
                    !isFaceDown && cardIdx !== null
                      ? (equityByCard.get(cardIdx) ?? null)
                      : null;
                  const card = cardIdx !== null ? getCard(cardIdx) : null;

                  return (
                    <div key={slotIdx} className="mini-slot-wrap">
                      <button
                        type="button"
                        className={`mini-card-btn ${alreadyPlayed ? 'mini-card-played' : ''}`}
                        data-facedown={isFaceDown ? 'true' : 'false'}
                        data-empty={card === null ? 'true' : 'false'}
                        data-active={isTargeted ? 'true' : 'false'}
                        onPointerDown={isFaceDown ? onPeekStart : undefined}
                        onPointerUp={isFaceDown ? onPeekEnd : undefined}
                        onPointerLeave={isFaceDown ? onPeekEnd : undefined}
                        onPointerCancel={isFaceDown ? onPeekEnd : undefined}
                        onContextMenu={
                          isFaceDown ? (e) => e.preventDefault() : undefined
                        }
                        onClick={() => {
                          if (canQuickPlay && cardIdx !== null) {
                            onQuickPlayFromHand(cardIdx);
                          } else {
                            onSelectTarget({ kind: 'myHand', slotIndex: slotIdx });
                          }
                        }}
                        aria-label={
                          card === null
                            ? `Select My Hand slot ${slotIdx + 1}`
                            : isFaceDown
                              ? `Hidden card #${slotIdx + 1} (hold to peek or tap to target)`
                              : canQuickPlay
                                ? `Play ${card.fullName}`
                                : card.fullName
                        }
                      >
                        {card === null ? (
                          <span className="mini-empty-label">#{slotIdx + 1}</span>
                        ) : isFaceDown ? (
                          <span className="mini-back-dot">✦</span>
                        ) : (
                          <>
                            <span className="mini-card-num">{card.number}</span>
                            <SuitIcon suit={card.suit} size={14} />
                            {eq !== null && (
                              <span className="mini-eq-tag">
                                {Math.round(eq * 100)}%
                              </span>
                            )}
                          </>
                        )}
                      </button>

                      {card !== null && (
                        <button
                          type="button"
                          className="mini-clear-x"
                          onClick={() => onClearMyHandSlot(slotIdx)}
                          aria-label={`Clear hand slot ${slotIdx + 1}`}
                          title="Clear slot"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {showPublicTable && (
            <div className="glance-table-col">
              {!readOnlyPublic && (
                <div className="glance-subhead">
                  <span>Table Tricks</span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                    {nextTurn && resolvedWinner === null
                      ? `Next: ${TRICK_SHORT[nextTurn.trickIndex]} ${
                          nextTurn.player === 'me' ? 'Yo' : 'Rival'
                        }`
                      : resolvedWinner !== null
                        ? `${resolvedWinner === 'me' ? 'Yo' : 'Rival'} won`
                        : 'Ready'}
                  </span>
                </div>
              )}

              <div className="compact-tricks-row">
                {([0, 1, 2] as const).map((tIdx) => {
                  const slot = handState.tricks[tIdx]!;
                  const w = trickWinners[tIdx];
                  const isOppNext =
                    nextTurn?.trickIndex === tIdx &&
                    nextTurn.player === 'opponent';
                  const isMeNext =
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

                  const renderMiniTrickChip = (
                    player: Player,
                    cIdx: CardIndex | null,
                    isNext: boolean,
                    isTargeted: boolean
                  ) => {
                    const c = cIdx !== null ? getCard(cIdx) : null;
                    if (readOnlyPublic) {
                      return (
                        <div className="trick-chip-static">
                          {c ? (
                            <>
                              <span>{c.number}</span>
                              <SuitIcon suit={c.suit} size={12} />
                            </>
                          ) : (
                            <span style={{ opacity: 0.45 }}>
                              {player === 'opponent' ? 'R' : 'Y'}
                            </span>
                          )}
                        </div>
                      );
                    }
                    return (
                      <button
                        type="button"
                        className="trick-chip-btn"
                        data-filled={c !== null ? 'true' : 'false'}
                        data-next={isNext ? 'true' : 'false'}
                        data-active={isTargeted ? 'true' : 'false'}
                        onClick={() => {
                          if (cIdx !== null) {
                            onClearTrickSlot(tIdx, player);
                          } else {
                            onSelectTarget({
                              kind: 'trick',
                              trickIndex: tIdx,
                              player,
                            });
                          }
                        }}
                        aria-label={
                          c
                            ? `${TRICK_SHORT[tIdx]} ${player}: ${c.fullName} (tap to clear)`
                            : `Target ${TRICK_SHORT[tIdx]} ${player}`
                        }
                      >
                        {c ? (
                          <>
                            <span>{c.number}</span>
                            <SuitIcon suit={c.suit} size={12} />
                          </>
                        ) : (
                          <span>
                            {player === 'opponent' ? 'R' : 'Y'}
                            {isNext ? '•' : ''}
                          </span>
                        )}
                      </button>
                    );
                  };

                  return (
                    <div
                      key={tIdx}
                      className="compact-trick-cell"
                      data-winner={w ?? 'none'}
                    >
                      <span className="compact-trick-hdr">
                        {TRICK_SHORT[tIdx]}
                        {w === 'me'
                          ? ' ✓'
                          : w === 'opponent'
                            ? ' ✕'
                            : w === 'parda'
                              ? ' ='
                              : ''}
                      </span>
                      {renderMiniTrickChip('opponent', slot.opponent, isOppNext, oppTargeted)}
                      {renderMiniTrickChip('me', slot.me, isMeNext, meTargeted)}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function formatShortCardLabel(cardIndex: CardIndex): string {
  const c = getCard(cardIndex);
  return `${c.number}${SUIT_SHORT[c.suit]}`;
}
