import { getEnvidoStakes, getTrucoStakes } from '../engine/rules';
import type { HandState, Player, ScoreboardState } from '../engine/types';

interface TrucoScoreboardProps {
  scoreboard: ScoreboardState;
  handState?: HandState;
  onAddPoints: (player: Player, delta: number, reason: string) => void;
  onSetTarget: (target: 15 | 30) => void;
  onRename: (player: Player, name: string) => void;
  onUndo: () => void;
  onResetScore: () => void;
  publicOnly?: boolean;
  flipped?: boolean;
  onToggleFlip?: () => void;
}

function MatchstickSquare({ count }: { count: number }) {
  const c = Math.max(0, Math.min(5, count));
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
      {/* 1: Top */}
      {c >= 1 && (
        <g>
          <line x1="6" y1="6" x2="30" y2="6" stroke="#ecd9a3" strokeWidth="3" strokeLinecap="round" />
          <circle cx="7" cy="6" r="2.4" fill="#d94f3d" />
        </g>
      )}
      {/* 2: Right */}
      {c >= 2 && (
        <g>
          <line x1="30" y1="6" x2="30" y2="30" stroke="#ecd9a3" strokeWidth="3" strokeLinecap="round" />
          <circle cx="30" cy="7" r="2.4" fill="#d94f3d" />
        </g>
      )}
      {/* 3: Bottom */}
      {c >= 3 && (
        <g>
          <line x1="30" y1="30" x2="6" y2="30" stroke="#ecd9a3" strokeWidth="3" strokeLinecap="round" />
          <circle cx="29" cy="30" r="2.4" fill="#d94f3d" />
        </g>
      )}
      {/* 4: Left */}
      {c >= 4 && (
        <g>
          <line x1="6" y1="30" x2="6" y2="6" stroke="#ecd9a3" strokeWidth="3" strokeLinecap="round" />
          <circle cx="6" cy="29" r="2.4" fill="#d94f3d" />
        </g>
      )}
      {/* 5: Diagonal */}
      {c >= 5 && (
        <g>
          <line x1="7" y1="29" x2="29" y2="7" stroke="#f5dfa4" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="28" cy="8" r="2.4" fill="#d94f3d" />
        </g>
      )}
    </svg>
  );
}

function MatchstickColumn({ points, target }: { points: number; target: 15 | 30 }) {
  const malasCount = Math.min(15, points);
  const buenasCount = target === 30 ? Math.max(0, Math.min(15, points - 15)) : 0;

  const renderZone = (pts: number) => {
    const groups = [0, 1, 2].map((g) => Math.max(0, Math.min(5, pts - g * 5)));
    return (
      <div className="fosforos-zone">
        {groups.map((cnt, idx) =>
          cnt > 0 ? (
            <MatchstickSquare key={idx} count={cnt} />
          ) : (
            <div
              key={idx}
              style={{
                inlineSize: '36px',
                blockSize: '36px',
                border: '1px dashed rgba(255,255,255,0.08)',
                borderRadius: '6px',
              }}
            />
          )
        )}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', inlineSize: '100%', alignItems: 'center' }}>
      <div className="score-zone-label">Malas ({malasCount}/15)</div>
      {renderZone(malasCount)}
      {target === 30 && (
        <>
          <div className="score-zone-label">Buenas ({buenasCount}/15)</div>
          {renderZone(buenasCount)}
        </>
      )}
    </div>
  );
}

export function TrucoScoreboard({
  scoreboard,
  handState,
  onAddPoints,
  onSetTarget,
  onRename,
  onUndo,
  onResetScore,
  publicOnly = false,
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

  return (
    <section className="panel-container" aria-label="Contador de Truco Scoreboard">
      <div className="panel-card">
        <div className="section-head">
          <h2 className="section-title">Contador de Truco</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
            {onToggleFlip && (
              <button
                type="button"
                className="btn"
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
                15 pts
              </button>
              <button
                type="button"
                className="btn-seg"
                aria-pressed={scoreboard.target === 30}
                onClick={() => onSetTarget(30)}
              >
                30 pts
              </button>
            </div>
            <button
              type="button"
              className="btn"
              onClick={onUndo}
              disabled={scoreboard.history.length === 0}
            >
              Undo
            </button>
            <button type="button" className="btn btn-danger" onClick={onResetScore}>
              Reset
            </button>
          </div>
        </div>

        {winner && (
          <div className="advice-banner" data-action="VALUE">
            <strong>Match won by {winner}!</strong>
          </div>
        )}

        <div className="scoreboard-grid">
          {(['me', 'opponent'] as const).map((player) => {
            const pts = player === 'me' ? scoreboard.me : scoreboard.opponent;
            const name = player === 'me' ? scoreboard.meName : scoreboard.opponentName;
            return (
              <div key={player} className="score-col">
                <input
                  type="text"
                  className="score-name-input"
                  value={name}
                  maxLength={16}
                  aria-label={`${player} scoreboard name`}
                  onChange={(e) => onRename(player, e.target.value)}
                />
                <div className="score-big-num">
                  {pts} <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>/ {scoreboard.target}</span>
                </div>

                <MatchstickColumn points={pts} target={scoreboard.target} />

                <div className="score-btn-row">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => onAddPoints(player, -1, 'Manual adjust')}
                    aria-label={`Subtract 1 point from ${name}`}
                  >
                    −1
                  </button>
                  <button
                    type="button"
                    className="btn btn-gold"
                    onClick={() => onAddPoints(player, 1, 'Manual +1')}
                    aria-label={`Add 1 point to ${name}`}
                  >
                    +1
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {!publicOnly && handState && trucoStakes && (
          <div className="call-group">
            <span className="stat-chip-label">Sync Current Hand Points</span>
            <div className="btn-wrap-row">
              <button
                type="button"
                className="btn"
                onClick={() =>
                  onAddPoints('me', trucoStakes.activePoints, 'Truco won')
                }
              >
                +{trucoStakes.activePoints} Truco ({scoreboard.meName})
              </button>
              <button
                type="button"
                className="btn"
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
                    className="btn"
                    onClick={() => {
                      const pts =
                        handState.envido.status === 'rejected'
                          ? envidoStakes.rejectedPoints
                          : envidoStakes.acceptedPoints;
                      onAddPoints('me', pts, 'Envido won');
                    }}
                  >
                    +
                    {handState.envido.status === 'rejected'
                      ? envidoStakes.rejectedPoints
                      : envidoStakes.acceptedPoints}{' '}
                    Envido ({scoreboard.meName})
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      const pts =
                        handState.envido.status === 'rejected'
                          ? envidoStakes.rejectedPoints
                          : envidoStakes.acceptedPoints;
                      onAddPoints('opponent', pts, 'Envido won');
                    }}
                  >
                    +
                    {handState.envido.status === 'rejected'
                      ? envidoStakes.rejectedPoints
                      : envidoStakes.acceptedPoints}{' '}
                    Envido ({scoreboard.opponentName})
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
