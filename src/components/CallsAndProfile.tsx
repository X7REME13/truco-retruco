import { isValidEnvidoScore } from '../engine/envido';
import type {
  CallStatus,
  EnvidoCallState,
  EnvidoLevel,
  HandState,
  OpponentProfile,
  Player,
  ProbabilityReport,
  TrucoCallState,
  TrucoLevel,
} from '../engine/types';

interface CallsAndProfileProps {
  handState: HandState;
  report: ProbabilityReport;
  onChangeProfile: (profile: OpponentProfile) => void;
  onChangeEnvido: (patch: Partial<EnvidoCallState>) => void;
  onChangeTruco: (patch: Partial<TrucoCallState>) => void;
}

const ENVIDO_LEVELS: { id: EnvidoLevel; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'envido', label: 'Envido (2)' },
  { id: 'envido_envido', label: 'Envido-Envido (4)' },
  { id: 'real_envido', label: 'Real Envido (3)' },
  { id: 'falta_envido', label: 'Falta Envido' },
];

const TRUCO_LEVELS: { id: TrucoLevel; label: string }[] = [
  { id: 'none', label: 'None (1)' },
  { id: 'truco', label: 'Truco (2)' },
  { id: 'retruco', label: 'Retruco (3)' },
  { id: 'vale_cuatro', label: 'Vale Cuatro (4)' },
];

const CALL_STATUSES: { id: CallStatus; label: string }[] = [
  { id: 'pending', label: 'Pending' },
  { id: 'accepted', label: 'Quiero' },
  { id: 'rejected', label: 'No Quiero' },
];

export function CallsAndProfile({
  handState,
  report,
  onChangeProfile,
  onChangeEnvido,
  onChangeTruco,
}: CallsAndProfileProps) {
  const { envido, truco, opponentProfile } = handState;

  const setEnvidoLevel = (level: EnvidoLevel) => {
    if (level === 'none') {
      onChangeEnvido({
        level: 'none',
        caller: null,
        status: 'none',
        opponentDeclaredPoints: null,
        opponentSonBuenas: false,
      });
      return;
    }
    onChangeEnvido({
      level,
      caller: envido.caller ?? 'opponent',
      status: envido.status === 'none' ? 'pending' : envido.status,
    });
  };

  const setTrucoLevel = (level: TrucoLevel) => {
    if (level === 'none') {
      onChangeTruco({ level: 'none', caller: null, status: 'none' });
      return;
    }
    onChangeTruco({
      level,
      caller: truco.caller ?? 'opponent',
      status: truco.status === 'none' ? 'pending' : truco.status,
    });
  };

  const honestPct = (report.trucoHonestWinProb * 100).toFixed(1);
  const blufferPct = (report.trucoBlufferWinProb * 100).toFixed(1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {/* Mentiroso / No Mentiroso Modifier */}
      <section className="panel-container" aria-label="Opponent Bluff Profile">
        <div className="panel-card">
          <div className="section-head">
            <h2 className="section-title">Opponent Modifier</h2>
            <span className="pill">
              {report.bayesianActive
                ? `Shift: ${honestPct}% vs ${blufferPct}%`
                : 'Active when calls are logged'}
            </span>
          </div>

          <div className="profile-toggle-card" role="group" aria-label="Opponent Profile">
            <button
              type="button"
              className="profile-choice"
              data-profile="honest"
              data-selected={opponentProfile === 'honest' ? 'true' : 'false'}
              aria-pressed={opponentProfile === 'honest'}
              onClick={() => onChangeProfile('honest')}
            >
              <span className="profile-choice-title" style={{ color: 'var(--win)' }}>
                NO MENTIROSO (Honest)
              </span>
              <span className="profile-choice-sub">
                Tight calling thresholds, ~2–5% bluff rate
              </span>
            </button>

            <button
              type="button"
              className="profile-choice"
              data-profile="bluffer"
              data-selected={opponentProfile === 'bluffer' ? 'true' : 'false'}
              aria-pressed={opponentProfile === 'bluffer'}
              onClick={() => onChangeProfile('bluffer')}
            >
              <span className="profile-choice-title" style={{ color: 'var(--bluff)' }}>
                MENTIROSO (Bluffer)
              </span>
              <span className="profile-choice-sub">
                Loose calls + polarized air bluffs on weak cards
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Envido & Truco Call Trackers */}
      <section className="panel-container" aria-label="Envido and Truco Calls">
        <div className="panel-card">
          <h2 className="section-title">Calls (Envido &amp; Truco)</h2>

          <div className="call-group">
            <div className="section-head">
              <strong style={{ fontSize: '0.82rem' }}>Envido</strong>
              {envido.level !== 'none' && (
                <div className="segmented-group" role="group" aria-label="Envido caller">
                  {(['opponent', 'me'] as Player[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      className="btn-seg"
                      aria-pressed={envido.caller === p}
                      onClick={() => onChangeEnvido({ caller: p })}
                    >
                      {p === 'opponent' ? 'Rival Called' : 'I Called'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="btn-wrap-row">
              {ENVIDO_LEVELS.map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  className={`btn ${envido.level === lvl.id ? 'btn-gold' : ''}`.trim()}
                  onClick={() => setEnvidoLevel(lvl.id)}
                >
                  {lvl.label}
                </button>
              ))}
            </div>

            {envido.level !== 'none' && (
              <>
                <div className="btn-wrap-row">
                  {CALL_STATUSES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      className={`btn ${envido.status === st.id ? 'btn-gold' : ''}`.trim()}
                      onClick={() => onChangeEnvido({ status: st.id })}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                <div className="envido-declared-row">
                  <label htmlFor="opp-envido-input">Rival Declared Pts:</label>
                  <input
                    id="opp-envido-input"
                    type="number"
                    min={0}
                    max={33}
                    placeholder="0–33"
                    className="num-input"
                    value={envido.opponentDeclaredPoints ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      if (raw === '') {
                        onChangeEnvido({ opponentDeclaredPoints: null });
                        return;
                      }
                      const num = Number(raw);
                      if (Number.isFinite(num) && num >= 0 && num <= 33) {
                        onChangeEnvido({
                          opponentDeclaredPoints: Math.trunc(num),
                          opponentSonBuenas: false,
                        });
                      }
                    }}
                  />
                  {envido.opponentDeclaredPoints !== null &&
                    !isValidEnvidoScore(envido.opponentDeclaredPoints) && (
                      <span style={{ color: 'var(--loss)', fontSize: '0.72rem' }}>
                        (8–19 invalid in Truco)
                      </span>
                    )}

                  <button
                    type="button"
                    className={`btn ${envido.opponentSonBuenas ? 'btn-gold' : ''}`.trim()}
                    onClick={() =>
                      onChangeEnvido({
                        opponentSonBuenas: !envido.opponentSonBuenas,
                        opponentDeclaredPoints: null,
                      })
                    }
                  >
                    Son buenas
                  </button>

                  {(envido.opponentDeclaredPoints !== null ||
                    envido.opponentSonBuenas) && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() =>
                        onChangeEnvido({
                          opponentDeclaredPoints: null,
                          opponentSonBuenas: false,
                        })
                      }
                    >
                      Clear
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="call-group">
            <div className="section-head">
              <strong style={{ fontSize: '0.82rem' }}>Truco</strong>
              {truco.level !== 'none' && (
                <div className="segmented-group" role="group" aria-label="Truco caller">
                  {(['opponent', 'me'] as Player[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      className="btn-seg"
                      aria-pressed={truco.caller === p}
                      onClick={() => onChangeTruco({ caller: p })}
                    >
                      {p === 'opponent' ? 'Rival Called' : 'I Called'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="btn-wrap-row">
              {TRUCO_LEVELS.map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  className={`btn ${truco.level === lvl.id ? 'btn-gold' : ''}`.trim()}
                  onClick={() => setTrucoLevel(lvl.id)}
                >
                  {lvl.label}
                </button>
              ))}
            </div>

            {truco.level !== 'none' && (
              <div className="btn-wrap-row">
                {CALL_STATUSES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={`btn ${truco.status === st.id ? 'btn-gold' : ''}`.trim()}
                    onClick={() => onChangeTruco({ status: st.id })}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
