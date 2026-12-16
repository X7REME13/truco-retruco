import { getEnvidoStakes, getTrucoStakes } from '../engine/rules';
import type { HandState, Player, ScoreboardState } from '../engine/types';

export interface TrucoScoreboardProps {
  scoreboard: ScoreboardState;
  handState?: HandState;
  onAddPoints: (player: Player, delta: number, reason: string) => void;
  onSetTarget: (target: 15 | 30) => void;
  onRename: (player: Player, name: string) => void;
  onUndo: () => void;
  onResetScore: () => void;
  publicOnly?: boolean;
  compact?: boolean;
  embedded?: boolean;
  flipped?: boolean;
  onToggleFlip?: () => void;
}

function MatchstickSquare({
  count,
  size = 34,
}: {
  count: number;
  size?: number;
}) {
  const c = Math.max(0, Math.min(5, count));
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      aria-hidden="true"
      className="fosforo-svg"
    >
      {/* Subtle chalk-groove outline showing empty frame slots */}
      <rect
        x="4.5"
        y="4.5"
        width="27"
        height="27"
        rx="3"
        fill="rgba(0, 0, 0, 0.22)"
        stroke="rgba(236, 217, 163, 0.08)"
        strokeWidth="1"
      />
      {c >= 1 && (
        <g>
          <line
            x1="6.5"
            y1="6.5"
            x2="29.5"
            y2="6.5"
            stroke="#f0d99f"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="7.5" cy="6.5" r="2.6" fill="#e04a37" />
          <circle cx="7" cy="5.9" r="0.8" fill="#ff9e8f" />
        </g>
      )}
      {c >= 2 && (
        <g>
          <line
            x1="29.5"
            y1="6.5"
            x2="29.5"
            y2="29.5"
            stroke="#edd292"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="29.5" cy="7.5" r="2.6" fill="#e04a37" />
          <circle cx="29" cy="6.9" r="0.8" fill="#ff9e8f" />
        </g>
      )}
      {c >= 3 && (
        <g>
          <line
            x1="29.5"
            y1="29.5"
            x2="6.5"
            y2="29.5"
            stroke="#e9cc88"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="28.5" cy="29.5" r="2.6" fill="#e04a37" />
          <circle cx="28" cy="28.9" r="0.8" fill="#ff9e8f" />
        </g>
      )}
      {c >= 4 && (
        <g>
          <line
            x1="6.5"
            y1="29.5"
            x2="6.5"
            y2="6.5"
            stroke="#f0d99f"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="6.5" cy="28.5" r="2.6" fill="#e04a37" />
          <circle cx="6" cy="27.9" r="0.8" fill="#ff9e8f" />
        </g>
      )}
      {c >= 5 && (
        <g>
          <line
            x1="7.5"
            y1="28.5"
            x2="28.5"
            y2="7.5"
            stroke="#fae5ae"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="27.8" cy="8.2" r="2.6" fill="#e04a37" />
          <circle cx="27.3" cy="7.6" r="0.8" fill="#ff9e8f" />
        </g>
      )}
    </svg>
  );
}

function MatchstickColumn({
  points,
  target,
  compact = false,
}: {
  points: number;
  target: 15 | 30;
  compact?: boolean;
}) {
  const malasCount = Math.min(15, points);
  const buenasCount = target === 30 ? Math.max(0, Math.min(15, points - 15)) : 0;
  const boxSize = compact ? 26 : 36;

  const renderZone = (pts: number) => {
    const groups = [0, 1, 2].map((g) => Math.max(0, Math.min(5, pts - g * 5)));
    return (
      <div
        className="contador-fosforos-zone"
        style={{ minBlockSize: `${boxSize + 4}px` }}
      >
        {groups.map((cnt, idx) =>
          cnt > 0 ? (
            <MatchstickSquare key={idx} count={cnt} size={boxSize} />
          ) : (
            <div
              key={idx}
              className="contador-empty-box"
              style={{
                inlineSize: `${boxSize}px`,
                blockSize: `${boxSize}px`,
              }}
              aria-hidden="true"
            />
          )
        )}
      </div>
    );
  };

  return (
    <div className="contador-zones-wrap">
      <div className="contador-zone-label">Malas ({malasCount}/15)</div>
      {renderZone(malasCount)}
      {target === 30 && (
        <>
          <div className="contador-zone-divider" aria-hidden="true" />
          <div className="contador-zone-label">Buenas ({buenasCount}/15)</div>
          {renderZone(buenasCount)}
        </>
      )}
    </div>
  );
}

/**
 * Prominent Argentine Contador de Truco matchstick scoreboard with wooden tablero
 * frame, Malas (0-15) and Buenas (16-30) SVG fosforos, quick point buttons,
 * 15/30 target toggle, Undo/Reset, live hand sync, and Flex 180° flip control.
 */
export function TrucoScoreboard({
  scoreboard,
  handState,
  onAddPoints,
  onSetTarget,
  onRename,
  onUndo,
  onResetScore,
  publicOnly = false,
  compact = false,
  embedded = false,
  flipped,
  onToggleFlip,
}: TrucoScoreboardProps) {
  const envidoStakes = handState
    ? getEnvidoStakes(
        handState.envido.level,
        scoreboard.me,
        scoreboard.opponent,
        scoreboard.target
      )
    : null;
  const trucoStakes = handState
    ? getTrucoStakes(handState.truco.level, handState.truco.status)
    : null;

  const winner =
    scoreboard.me >= scoreboard.target
      ? scoreboard.meName
      : scoreboard.opponent >= scoreboard.target
        ? scoreboard.opponentName
        : null;

  const envidoPoints =
    envidoStakes && handState
      ? handState.envido.status === 'rejected'
        ? envidoStakes.rejectedPoints
        : envidoStakes.acceptedPoints
      : 0;

  const inner = (
    <div className={`contador-board ${compact ? 'contador-compact' : ''}`}>
      <div className="contador-header">
        {!embedded && (
          <div className="contador-title-group">
            <h2 className="contador-title">Contador de Truco</h2>
            <span className="contador-target-chip">a {scoreboard.target}</span>
          </div>
        )}

        <div
          className="contador-controls"
          style={embedded ? { marginInlineStart: 'auto' } : undefined}
        >
          {onToggleFlip && (
            <button
              type="button"
              className="btn btn-xs"
              aria-pressed={flipped ? 'true' : 'false'}
              onClick={onToggleFlip}
              title="Rotate public pane 180° for Tabletop Face-Out view"
            >
              {flipped ? 'Unflip 180°' : 'Flip 180°'}
            </button>
          )}

          <div className="segmented-group" role="group" aria-label="Match Target">
            <button
              type="button"
              className="btn-seg"
              aria-pressed={scoreboard.target === 15}
              onClick={() => onSetTarget(15)}
            >
              15
            </button>
            <button
              type="button"
              className="btn-seg"
              aria-pressed={scoreboard.target === 30}
              onClick={() => onSetTarget(30)}
            >
              30
            </button>
          </div>

          <button
            type="button"
            className="btn btn-xs"
            onClick={onUndo}
            disabled={scoreboard.history.length === 0}
          >
            Undo
          </button>

          <button
            type="button"
            className="btn btn-xs btn-danger"
            onClick={onResetScore}
          >
            Reset
          </button>
        </div>
      </div>

      {winner && (
        <div className="contador-winner-banner" role="status">
          <strong>Match won by {winner}!</strong>
          <span>
            {scoreboard.me} – {scoreboard.opponent}
          </span>
        </div>
      )}

      <div className="contador-grid">
        {(['me', 'opponent'] as const).map((player) => {
          const pts = player === 'me' ? scoreboard.me : scoreboard.opponent;
          const name =
            player === 'me' ? scoreboard.meName : scoreboard.opponentName;
          const isBuenas = scoreboard.target === 30 && pts > 15;
          const quickDeltas = compact ? ([-1, 1] as const) : ([-1, 1, 2, 3] as const);

          return (
            <div
              key={player}
              className={`contador-col ${compact ? 'contador-col-compact' : ''}`}
              data-player={player}
            >
              <div className="contador-col-top">
                <input
                  type="text"
                  className="contador-name-input"
                  value={name}
                  maxLength={16}
                  aria-label={`${player} scoreboard name`}
                  onChange={(e) => onRename(player, e.target.value)}
                />

                <div className="contador-score-row">
                  <span className="contador-big-num" data-player={player}>
                    {pts}
                  </span>
                  <span className="contador-target-den">/ {scoreboard.target}</span>
                  <span
                    className={`contador-stage-pill ${
                      isBuenas ? 'is-buenas' : 'is-malas'
                    }`}
                  >
                    {isBuenas ? 'Buenas' : 'Malas'}
                  </span>
                </div>
              </div>

              <MatchstickColumn
                points={pts}
                target={scoreboard.target}
                compact={compact}
              />

              <div
                className={`contador-btn-grid ${
                  compact ? 'contador-btn-grid-compact' : ''
                }`}
              >
                {quickDeltas.map((delta) => {
                  const isNegative = delta < 0;
                  const disabled = isNegative
                    ? pts <= 0
                    : pts >= scoreboard.target;
                  return (
                    <button
                      key={delta}
                      type="button"
                      className={`btn btn-xs contador-pt-btn ${
                        isNegative ? '' : 'btn-gold'
                      }`}
                      disabled={disabled}
                      onClick={() =>
                        onAddPoints(
                          player,
                          delta,
                          isNegative ? 'Manual adjust' : `Manual +${delta}`
                        )
                      }
                      aria-label={
                        isNegative
                          ? `Subtract 1 point from ${name}`
                          : `Add ${delta} ${delta === 1 ? 'point' : 'points'} to ${name}`
                      }
                    >
                      {isNegative ? '−1' : `+${delta}`}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {!publicOnly && handState && trucoStakes && (
        <div className="contador-sync-group">
          <div className="contador-sync-head">
            <span className="stat-chip-label">Sync Current Hand Points</span>
            <span className="contador-sync-stakes">
              Truco {trucoStakes.activePoints}
              {envidoPoints > 0 ? ` · Envido ${envidoPoints}` : ''}
            </span>
          </div>

          <div className="btn-wrap-row">
            <button
              type="button"
              className="btn btn-xs contador-sync-btn"
              onClick={() =>
                onAddPoints('me', trucoStakes.activePoints, 'Truco won')
              }
            >
              +{trucoStakes.activePoints} Truco ({scoreboard.meName})
            </button>
            <button
              type="button"
              className="btn btn-xs contador-sync-btn"
              onClick={() =>
                onAddPoints('opponent', trucoStakes.activePoints, 'Truco won')
              }
            >
              +{trucoStakes.activePoints} Truco ({scoreboard.opponentName})
            </button>

            {envidoStakes && handState.envido.level !== 'none' && (
              <>
                <button
                  type="button"
                  className="btn btn-xs contador-sync-btn"
                  onClick={() => onAddPoints('me', envidoPoints, 'Envido won')}
                >
                  +{envidoPoints} Envido ({scoreboard.meName})
                </button>
                <button
                  type="button"
                  className="btn btn-xs contador-sync-btn"
                  onClick={() =>
                    onAddPoints('opponent', envidoPoints, 'Envido won')
                  }
                >
                  +{envidoPoints} Envido ({scoreboard.opponentName})
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) return inner;

  return (
    <section
      className="panel-container"
      aria-label="Contador de Truco Scoreboard"
    >
      <div className="contador-wood-frame">{inner}</div>
    </section>
  );
}
