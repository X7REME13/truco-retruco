import { useEffect, useId, useRef, useState } from 'react';
import {
  describeEnvidoDialogue,
  describeTrucoDialogue,
  getEnvidoLevelLabel,
  getNextEnvidoRaises,
  getPlayerLabel,
  getTrucoLevelLabel,
} from '../engine/callFlow';
import { isValidEnvidoScore } from '../engine/envido';
import {
  getEnvidoStakes,
  getTrucoStakes,
  isEnvidoWindowOpen,
} from '../engine/rules';
import type {
  EnvidoCallState,
  EnvidoLevel,
  HandState,
  Player,
  ScoreboardState,
  TrucoCallState,
} from '../engine/types';

export interface CallsDialogueProps {
  handState: HandState;
  scoreboard: ScoreboardState;
  onChangeEnvido: (patch: Partial<EnvidoCallState>) => void;
  onChangeTruco: (patch: Partial<TrucoCallState>) => void;
  embedded?: boolean;
}

const ENVIDO_OPENING_LEVELS: readonly EnvidoLevel[] = getNextEnvidoRaises('none');

function formatPtsShort(points: number): string {
  return points === 1 ? '1 pt' : `${points} pts`;
}

export function CallsDialogue({
  handState,
  scoreboard,
  onChangeEnvido,
  onChangeTruco,
  embedded = false,
}: CallsDialogueProps) {
  const { truco, envido, mano } = handState;
  const envidoInputId = useId();

  const trucoInfo = describeTrucoDialogue(truco);
  const trucoStakes = getTrucoStakes(truco.level, truco.status);

  const envidoInfo = describeEnvidoDialogue(envido, scoreboard);
  const faltaStakes = getEnvidoStakes(
    'falta_envido',
    scoreboard.me,
    scoreboard.opponent,
    scoreboard.target
  );
  const envidoWindowOpen = isEnvidoWindowOpen(handState);

  const [draftPoints, setDraftPoints] = useState<string>(() =>
    envido.opponentDeclaredPoints === null ? '' : String(envido.opponentDeclaredPoints)
  );
  const lastCommittedRef = useRef<number | null>(envido.opponentDeclaredPoints);

  useEffect(() => {
    if (envido.status !== 'accepted') {
      lastCommittedRef.current = envido.opponentDeclaredPoints;
      setDraftPoints(
        envido.opponentDeclaredPoints === null
          ? ''
          : String(envido.opponentDeclaredPoints)
      );
      return;
    }

    if (envido.opponentDeclaredPoints !== lastCommittedRef.current) {
      lastCommittedRef.current = envido.opponentDeclaredPoints;
      setDraftPoints(
        envido.opponentDeclaredPoints === null
          ? ''
          : String(envido.opponentDeclaredPoints)
      );
    }
  }, [envido.opponentDeclaredPoints, envido.status]);

  const resetTruco = () => {
    onChangeTruco({ level: 'none', caller: null, status: 'none' });
  };

  const resetEnvido = () => {
    lastCommittedRef.current = null;
    setDraftPoints('');
    onChangeEnvido({
      level: 'none',
      caller: null,
      status: 'none',
      opponentDeclaredPoints: null,
      opponentSonBuenas: false,
    });
  };

  const clearEnvidoShowdown = () => {
    lastCommittedRef.current = null;
    setDraftPoints('');
    onChangeEnvido({
      opponentDeclaredPoints: null,
      opponentSonBuenas: false,
    });
  };

  const handleDeclaredPointsChange = (raw: string) => {
    setDraftPoints(raw);
    const trimmed = raw.trim();
    if (trimmed === '') {
      lastCommittedRef.current = null;
      onChangeEnvido({ opponentDeclaredPoints: null });
      return;
    }

    const parsed = Number(trimmed);
    if (Number.isInteger(parsed) && isValidEnvidoScore(parsed)) {
      lastCommittedRef.current = parsed;
      onChangeEnvido({
        opponentDeclaredPoints: parsed,
        opponentSonBuenas: false,
      });
    } else {
      lastCommittedRef.current = null;
      onChangeEnvido({ opponentDeclaredPoints: null });
    }
  };

  const trimmedDraft = draftPoints.trim();
  const parsedDraft = trimmedDraft === '' ? null : Number(trimmedDraft);
  const draftIsInvalid =
    (trimmedDraft !== '' &&
      (parsedDraft === null ||
        !Number.isInteger(parsedDraft) ||
        !isValidEnvidoScore(parsedDraft))) ||
    (envido.opponentDeclaredPoints !== null &&
      !isValidEnvidoScore(envido.opponentDeclaredPoints));

  const renderTrucoPanel = () => {
    const isIdle = truco.level === 'none' || truco.status === 'none';
    const nextEscalationPts = trucoInfo.canEscalate
      ? getTrucoStakes(trucoInfo.canEscalate, 'pending').acceptedPoints
      : null;

    return (
      <div
        className="call-dialogue-card"
        data-call="truco"
        data-tone={trucoInfo.statusTone}
        data-caller={truco.caller ?? 'none'}
      >
        <div className="call-card-header">
          <div className="call-card-title-row">
            <strong className="call-card-title">Truco</strong>
            <span
              className={`pill ${
                trucoInfo.statusTone === 'pending'
                  ? 'pill-gold'
                  : trucoInfo.statusTone === 'accepted'
                    ? 'pill-win'
                    : trucoInfo.statusTone === 'rejected'
                      ? 'pill-loss'
                      : ''
              }`.trim()}
            >
              {isIdle
                ? '1 pt base'
                : truco.status === 'rejected'
                  ? `+${formatPtsShort(trucoStakes.rejectedPoints)}`
                  : formatPtsShort(trucoStakes.acceptedPoints)}
            </span>
          </div>

          {!isIdle && (
            <button
              type="button"
              className="btn btn-xs call-reset-btn"
              onClick={resetTruco}
              aria-label="Reset Truco call"
            >
              Reset
            </button>
          )}
        </div>

        {isIdle && (
          <div className="call-party-pair" role="group" aria-label="Open Truco call">
            <button
              type="button"
              className="call-party-btn call-party-me"
              onClick={() =>
                onChangeTruco({ level: 'truco', caller: 'me', status: 'pending' })
              }
            >
              <span className="call-party-tag">Yo</span>
              <span>Yo canto Truco (2)</span>
            </button>

            <button
              type="button"
              className="call-party-btn call-party-opp"
              onClick={() =>
                onChangeTruco({
                  level: 'truco',
                  caller: 'opponent',
                  status: 'pending',
                })
              }
            >
              <span className="call-party-tag">Rival</span>
              <span>Rival canta Truco (2)</span>
            </button>
          </div>
        )}

        {!isIdle && truco.status === 'pending' && (
          <>
            <div
              className="call-loud-callout"
              data-tone="pending"
              data-responder={trucoInfo.responder ?? 'none'}
            >
              <div className="call-callout-top">
                <span className="call-turn-badge" data-responder={trucoInfo.responder ?? 'none'}>
                  {trucoInfo.responder === 'me'
                    ? 'Tu respuesta'
                    : trucoInfo.responder === 'opponent'
                      ? 'Respuesta del Rival'
                      : 'Caller needed'}
                </span>
                <span className="call-callout-headline">{trucoInfo.headline}</span>
              </div>
              <p className="call-callout-subline">{trucoInfo.subline}</p>
            </div>

            {trucoInfo.responder === null ? (
              <div className="call-response-row" role="group" aria-label="Select Truco caller">
                <button
                  type="button"
                  className="btn btn-xs call-action-quiero"
                  onClick={() => onChangeTruco({ caller: 'me' })}
                >
                  Yo called
                </button>
                <button
                  type="button"
                  className="btn btn-xs call-action-noquiero"
                  onClick={() => onChangeTruco({ caller: 'opponent' })}
                >
                  Rival called
                </button>
              </div>
            ) : (
              <div className="call-response-row" role="group" aria-label="Truco response actions">
                <button
                  type="button"
                  className="btn call-action-quiero"
                  onClick={() => onChangeTruco({ status: 'accepted' })}
                >
                  {trucoInfo.responder === 'me' ? 'Yo digo Quiero' : 'Rival dice Quiero'}
                </button>

                <button
                  type="button"
                  className="btn call-action-noquiero"
                  onClick={() => onChangeTruco({ status: 'rejected' })}
                >
                  {trucoInfo.responder === 'me'
                    ? 'Yo digo No Quiero'
                    : 'Rival dice No Quiero'}
                </button>

                {trucoInfo.canEscalate !== null && nextEscalationPts !== null && (
                  <button
                    type="button"
                    className="btn btn-gold call-action-raise"
                    onClick={() =>
                      onChangeTruco({
                        level: trucoInfo.canEscalate!,
                        caller: trucoInfo.responder,
                        status: 'pending',
                      })
                    }
                  >
                    {trucoInfo.responder === 'me' ? 'Yo canto' : 'Rival canta'}{' '}
                    {getTrucoLevelLabel(trucoInfo.canEscalate)} ({nextEscalationPts})
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {!isIdle && truco.status === 'accepted' && (
          <>
            <div className="call-loud-callout" data-tone="accepted">
              <div className="call-callout-top">
                <span className="call-callout-headline">{trucoInfo.headline}</span>
              </div>
              <div className="call-role-pills">
                <span className="pill">Called by: {trucoInfo.callerLabel}</span>
                <span className="pill pill-win">
                  Quiero (holds el quiero): {getPlayerLabel(trucoInfo.responder)}
                </span>
              </div>
              <p className="call-callout-subline">{trucoInfo.subline}</p>
            </div>

            {trucoInfo.responder !== null &&
              trucoInfo.canEscalate !== null &&
              nextEscalationPts !== null && (
                <div className="call-escalation-bar">
                  <span className="call-escalation-hint">
                    Only {getPlayerLabel(trucoInfo.responder)} holds el quiero:
                  </span>
                  <button
                    type="button"
                    className={`btn call-action-raise ${
                      trucoInfo.responder === 'me' ? 'call-raise-me' : 'call-raise-opp'
                    }`}
                    onClick={() =>
                      onChangeTruco({
                        level: trucoInfo.canEscalate!,
                        caller: trucoInfo.responder,
                        status: 'pending',
                      })
                    }
                  >
                    {trucoInfo.responder === 'me' ? 'Yo canto' : 'Rival canta'}{' '}
                    {getTrucoLevelLabel(trucoInfo.canEscalate)} ({nextEscalationPts})
                  </button>
                </div>
              )}
          </>
        )}

        {!isIdle && truco.status === 'rejected' && (
          <div className="call-loud-callout" data-tone="rejected">
            <div className="call-callout-top">
              <span className="call-callout-headline">{trucoInfo.headline}</span>
            </div>
            <div className="call-role-pills">
              <span className="pill pill-loss">
                Folded: {getPlayerLabel(trucoInfo.responder)}
              </span>
              <span className="pill pill-gold">
                Awarded: +{formatPtsShort(trucoStakes.rejectedPoints)} to{' '}
                {trucoInfo.callerLabel}
              </span>
            </div>
            <p className="call-callout-subline">{trucoInfo.subline}</p>
          </div>
        )}
      </div>
    );
  };

  const renderEnvidoPanel = () => {
    const isIdle = envido.level === 'none' || envido.status === 'none';

    const renderOpeningParty = (party: Player) => {
      const label = party === 'me' ? 'Yo canto:' : 'Rival canta:';
      return (
        <div
          className="envido-party-group"
          data-party={party}
          role="group"
          aria-label={`${party === 'me' ? 'Yo' : 'Rival'} Envido calls`}
        >
          <span className="envido-party-label">{label}</span>
          <div className="envido-party-buttons">
            {ENVIDO_OPENING_LEVELS.map((lvl) => {
              const stakes = getEnvidoStakes(
                lvl,
                scoreboard.me,
                scoreboard.opponent,
                scoreboard.target
              );
              return (
                <button
                  key={lvl}
                  type="button"
                  className={`btn btn-xs ${
                    party === 'me' ? 'call-btn-me-soft' : 'call-btn-opp-soft'
                  }`}
                  onClick={() => {
                    lastCommittedRef.current = null;
                    setDraftPoints('');
                    onChangeEnvido({
                      level: lvl,
                      caller: party,
                      status: 'pending',
                      opponentDeclaredPoints: null,
                      opponentSonBuenas: false,
                    });
                  }}
                >
                  {getEnvidoLevelLabel(lvl)} ({stakes.acceptedPoints})
                </button>
              );
            })}
          </div>
        </div>
      );
    };

    return (
      <div
        className="call-dialogue-card"
        data-call="envido"
        data-tone={envidoInfo.statusTone}
        data-caller={envido.caller ?? 'none'}
      >
        <div className="call-card-header">
          <div className="call-card-title-row">
            <strong className="call-card-title">Envido</strong>
            <span
              className={`pill ${
                envidoInfo.statusTone === 'pending'
                  ? 'pill-gold'
                  : envidoInfo.statusTone === 'accepted'
                    ? 'pill-win'
                    : envidoInfo.statusTone === 'rejected'
                      ? 'pill-loss'
                      : ''
              }`.trim()}
            >
              {isIdle
                ? `Falta = ${formatPtsShort(faltaStakes.acceptedPoints)}`
                : envido.status === 'rejected'
                  ? `+${formatPtsShort(envidoInfo.rejectedPoints)}`
                  : `${formatPtsShort(envidoInfo.acceptedPoints)}`}
            </span>
            {isIdle && !envidoWindowOpen && (
              <span className="pill" title="Segunda already started on the table">
                Segunda started
              </span>
            )}
          </div>

          {!isIdle && (
            <button
              type="button"
              className="btn btn-xs call-reset-btn"
              onClick={resetEnvido}
              aria-label="Reset Envido call"
            >
              Reset
            </button>
          )}
        </div>

        {isIdle && (
          <div className="envido-idle-parties">
            {renderOpeningParty('me')}
            {renderOpeningParty('opponent')}
          </div>
        )}

        {!isIdle && envido.status === 'pending' && (
          <>
            <div
              className="call-loud-callout"
              data-tone="pending"
              data-responder={envidoInfo.responder ?? 'none'}
            >
              <div className="call-callout-top">
                <span className="call-turn-badge" data-responder={envidoInfo.responder ?? 'none'}>
                  {envidoInfo.responder === 'me'
                    ? 'Tu respuesta'
                    : envidoInfo.responder === 'opponent'
                      ? 'Respuesta del Rival'
                      : 'Caller needed'}
                </span>
                <span className="call-callout-headline">{envidoInfo.headline}</span>
              </div>
              <div className="call-role-pills">
                <span className="pill pill-gold">
                  Quiero: {formatPtsShort(envidoInfo.acceptedPoints)}
                </span>
                <span className="pill">
                  No Quiero: +{formatPtsShort(envidoInfo.rejectedPoints)} to{' '}
                  {envidoInfo.callerLabel}
                </span>
              </div>
              <p className="call-callout-subline">{envidoInfo.subline}</p>
            </div>

            {envidoInfo.responder === null ? (
              <div className="call-response-row" role="group" aria-label="Select Envido caller">
                <button
                  type="button"
                  className="btn btn-xs call-action-quiero"
                  onClick={() => onChangeEnvido({ caller: 'me' })}
                >
                  Yo called
                </button>
                <button
                  type="button"
                  className="btn btn-xs call-action-noquiero"
                  onClick={() => onChangeEnvido({ caller: 'opponent' })}
                >
                  Rival called
                </button>
              </div>
            ) : (
              <div className="envido-pending-actions">
                <div className="call-response-row" role="group" aria-label="Envido response actions">
                  <button
                    type="button"
                    className="btn call-action-quiero"
                    onClick={() => onChangeEnvido({ status: 'accepted' })}
                  >
                    {envidoInfo.responder === 'me' ? 'Yo digo Quiero' : 'Rival dice Quiero'} (
                    {envidoInfo.acceptedPoints})
                  </button>

                  <button
                    type="button"
                    className="btn call-action-noquiero"
                    onClick={() => onChangeEnvido({ status: 'rejected' })}
                  >
                    {envidoInfo.responder === 'me'
                      ? 'Yo digo No Quiero'
                      : 'Rival dice No Quiero'}{' '}
                    (+{envidoInfo.rejectedPoints})
                  </button>
                </div>

                {envidoInfo.nextRaises.length > 0 && (
                  <div className="envido-raises-row" role="group" aria-label="Envido legal raises">
                    <span className="envido-raises-label">
                      {envidoInfo.responder === 'me' ? 'Yo subo a:' : 'Rival sube a:'}
                    </span>
                    <div className="envido-party-buttons">
                      {envidoInfo.nextRaises.map((raiseLvl) => {
                        const raiseStakes = getEnvidoStakes(
                          raiseLvl,
                          scoreboard.me,
                          scoreboard.opponent,
                          scoreboard.target
                        );
                        return (
                          <button
                            key={raiseLvl}
                            type="button"
                            className="btn btn-xs btn-gold"
                            onClick={() =>
                              onChangeEnvido({
                                level: raiseLvl,
                                caller: envidoInfo.responder,
                                status: 'pending',
                              })
                            }
                          >
                            {getEnvidoLevelLabel(raiseLvl)} ({raiseStakes.acceptedPoints})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {!isIdle && envido.status === 'accepted' && (
          <>
            <div className="call-loud-callout" data-tone="accepted">
              <div className="call-callout-top">
                <span className="call-callout-headline">{envidoInfo.headline}</span>
              </div>
              <div className="call-role-pills">
                <span className="pill">Called by: {envidoInfo.callerLabel}</span>
                <span className="pill pill-win">
                  Quiero: {getPlayerLabel(envidoInfo.responder)}
                </span>
              </div>
              <p className="call-callout-subline">{envidoInfo.subline}</p>
            </div>

            <div className="envido-showdown-box">
              <div className="envido-showdown-head">
                <span className="envido-showdown-rule">Mano announces points first</span>
                <span className="pill pill-gold">
                  Mano: {mano === 'me' ? 'Yo' : 'Rival'}
                </span>
              </div>

              <div className="envido-declared-controls">
                <label htmlFor={envidoInputId} className="envido-input-label">
                  Rival points:
                </label>
                <input
                  id={envidoInputId}
                  type="number"
                  min={0}
                  max={33}
                  inputMode="numeric"
                  placeholder="0–33"
                  className={`calls-num-input ${draftIsInvalid ? 'calls-input-invalid' : ''}`.trim()}
                  value={draftPoints}
                  aria-invalid={draftIsInvalid ? 'true' : 'false'}
                  onChange={(e) => handleDeclaredPointsChange(e.target.value)}
                />

                <button
                  type="button"
                  className={`btn btn-xs ${envido.opponentSonBuenas ? 'btn-gold' : ''}`.trim()}
                  aria-pressed={envido.opponentSonBuenas}
                  onClick={() => {
                    lastCommittedRef.current = null;
                    setDraftPoints('');
                    onChangeEnvido({
                      opponentSonBuenas: !envido.opponentSonBuenas,
                      opponentDeclaredPoints: null,
                    });
                  }}
                >
                  Rival dijo &ldquo;Son buenas&rdquo;
                </button>

                <button
                  type="button"
                  className="btn btn-xs"
                  disabled={
                    envido.opponentDeclaredPoints === null &&
                    !envido.opponentSonBuenas &&
                    draftPoints === ''
                  }
                  onClick={clearEnvidoShowdown}
                >
                  Clear
                </button>
              </div>

              {draftIsInvalid && (
                <div className="calls-validation-error" role="alert">
                  Invalid Envido score (valid: 0–7 or 20–33; 8–19 are impossible).
                </div>
              )}
            </div>
          </>
        )}

        {!isIdle && envido.status === 'rejected' && (
          <div className="call-loud-callout" data-tone="rejected">
            <div className="call-callout-top">
              <span className="call-callout-headline">{envidoInfo.headline}</span>
            </div>
            <div className="call-role-pills">
              <span className="pill pill-loss">
                Folded: {getPlayerLabel(envidoInfo.responder)}
              </span>
              <span className="pill pill-gold">
                Awarded: +{formatPtsShort(envidoInfo.rejectedPoints)} to{' '}
                {envidoInfo.callerLabel}
              </span>
            </div>
            <p className="call-callout-subline">{envidoInfo.subline}</p>
          </div>
        )}
      </div>
    );
  };

  const inner = (
    <div className="calls-dialogue-root">
      {renderTrucoPanel()}
      {renderEnvidoPanel()}
    </div>
  );

  if (embedded) return inner;

  return (
    <section className="panel-container" aria-label="2-Party Truco and Envido Calls Dialogue">
      <div className="panel-card">{inner}</div>
    </section>
  );
}
