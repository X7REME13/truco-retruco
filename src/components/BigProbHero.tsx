import { getTrucoStakes } from '../engine/rules';
import type { HandState, Player, ProbabilityReport } from '../engine/types';

export interface BigProbHeroProps {
  report: ProbabilityReport;
  handState: HandState;
  stealthHud: boolean;
  onToggleStealthHud: () => void;
  onToggleProfile: () => void;
  onAwardTrucoAndNext: (winner: Player, pts: number) => void;
}

const TRUCO_LEVEL_LABELS: Record<HandState['truco']['level'], string> = {
  none: 'Base Hand',
  truco: 'Truco',
  retruco: 'Retruco',
  vale_cuatro: 'Vale Cuatro',
};

function formatSolverLabel(
  method: ProbabilityReport['method'],
  sampleCount: number
): string {
  const formatted = sampleCount.toLocaleString('en-US');
  return method === 'exact' ? `Exact: ${formatted}` : `MC: ${formatted}`;
}

function formatSignedDelta(deltaPctPoints: number): string {
  const rounded = Math.round(deltaPctPoints * 10) / 10;
  if (Math.abs(rounded) < 0.05) return '0.0%';
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)}%`;
}

/**
 * Prominent top Win Probability hero card displaying Yo vs Rival Truco odds,
 * Envido win badge, solver precision pill, 1-tap NO MENTIROSO / MENTIROSO toggle
 * with live Bayesian delta, pot-odds QUIERO / NO QUIERO banner, 1-click hand
 * resolution award CTA, and a low-glare monochrome Stealth HUD mode.
 */
export function BigProbHero({
  report,
  handState,
  stealthHud,
  onToggleStealthHud,
  onToggleProfile,
  onAwardTrucoAndNext,
}: BigProbHeroProps) {
  const mePctExact = Math.max(0, Math.min(100, report.trucoWinProb * 100));
  const mePctRounded = Math.round(mePctExact);
  const oppPctRounded = 100 - mePctRounded;

  const envPct =
    report.envidoWinProb !== null
      ? Math.round(report.envidoWinProb * 100)
      : null;

  const solverText = formatSolverLabel(report.method, report.sampleCount);
  const trucoStakes = getTrucoStakes(handState.truco.level, handState.truco.status);

  const isBluffer = handState.opponentProfile === 'bluffer';
  const profileLabel = isBluffer ? 'MENTIROSO' : 'NO MENTIROSO';
  const altProfileLabel = isBluffer ? 'No Mentiroso' : 'Mentiroso';
  const rawPct = report.trucoRawWinProb * 100;
  const deltaVsRaw = mePctExact - rawPct;
  const altProbPct = Math.round(
    (isBluffer ? report.trucoHonestWinProb : report.trucoBlufferWinProb) * 100
  );

  const resolvedWinner = report.handResolvedWinner;
  const advice = report.advice;
  const showPotOddsCall =
    advice.action === 'QUIERO' || advice.action === 'NO_QUIERO';

  const stakeLabel = `${TRUCO_LEVEL_LABELS[handState.truco.level]} · ${trucoStakes.activePoints} ${
    trucoStakes.activePoints === 1 ? 'pt' : 'pts'
  }`;

  if (stealthHud) {
    return (
      <section className="panel-container" aria-label="Live Win Probability (Stealth HUD)">
        <div className="prob-hero-stealth">
          <div className="prob-hero-stealth-top">
            <div className="prob-hero-stealth-badges">
              <span className="prob-stealth-tag">STEALTH HUD</span>
              <span className="prob-stealth-chip">
                Envido <strong>{envPct !== null ? `${envPct}%` : '—'}</strong>
              </span>
              <span className="prob-stealth-chip">{solverText}</span>
            </div>

            <div className="prob-hero-stealth-actions">
              <button
                type="button"
                className="btn btn-xs prob-stealth-btn"
                onClick={onToggleProfile}
                aria-pressed={isBluffer}
                title={`Switch opponent profile to ${altProfileLabel}`}
              >
                <span>{profileLabel}</span>
                {report.bayesianActive && (
                  <span className="prob-stealth-delta">
                    Δ {formatSignedDelta(deltaVsRaw)}
                  </span>
                )}
              </button>
              <button
                type="button"
                className="btn btn-xs prob-stealth-btn"
                onClick={onToggleStealthHud}
                aria-pressed={true}
                title="Exit Stealth HUD and restore full colors"
              >
                Full HUD
              </button>
            </div>
          </div>

          <div className="prob-hero-stealth-figures">
            <span className="prob-stealth-side">
              <span className="prob-stealth-who">Yo</span> {mePctRounded}%
            </span>
            <span className="prob-stealth-vs">vs</span>
            <span className="prob-stealth-side prob-stealth-opp">
              <span className="prob-stealth-who">Rival</span> {oppPctRounded}%
            </span>
          </div>

          <div
            className="prob-stealth-bar-track"
            role="progressbar"
            aria-valuenow={mePctRounded}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Yo vs Rival Truco win probability"
          >
            <div
              className="prob-stealth-bar-fill"
              style={{ inlineSize: `${mePctExact}%` }}
            />
          </div>

          {(showPotOddsCall ||
            resolvedWinner !== null ||
            report.evidenceConflict ||
            advice.action === 'VALUE') && (
            <div className="prob-stealth-banner">
              <span className="prob-stealth-banner-text">
                {report.evidenceConflict
                  ? 'Envido conflict — using card-only prior. '
                  : ''}
                {showPotOddsCall ? (
                  <>
                    <strong>
                      {advice.action === 'QUIERO' ? 'QUIERO' : 'NO QUIERO'}
                    </strong>{' '}
                    · {advice.summary}
                  </>
                ) : (
                  advice.summary
                )}
              </span>

              {resolvedWinner !== null && (
                <button
                  type="button"
                  className="btn btn-xs prob-stealth-btn prob-stealth-award"
                  onClick={() =>
                    onAwardTrucoAndNext(resolvedWinner, trucoStakes.activePoints)
                  }
                >
                  Award +{trucoStakes.activePoints} &amp; Next Hand
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="panel-container" aria-label="Live Win Probability">
      <div className="panel-card prob-hero-card">
        {/* Top Meta Strip: Context + Envido % Badge + Solver Pill + Stealth Toggle */}
        <div className="prob-hero-top">
          <div className="prob-hero-eyebrow-group">
            <span className="prob-hero-eyebrow">Win Probability</span>
            <span className="pill prob-hero-stake-pill">
              Mano: {handState.mano === 'me' ? 'Yo' : 'Rival'} · {stakeLabel}
            </span>
          </div>

          <div className="prob-hero-pills">
            <span
              className={`pill prob-hero-env-pill ${
                envPct !== null && envPct >= 55
                  ? 'pill-win'
                  : envPct !== null && envPct < 42
                    ? 'pill-loss'
                    : 'pill-gold'
              }`}
              title="Envido win probability"
            >
              Envido {envPct !== null ? `${envPct}%` : '—'}
            </span>

            <span
              className="pill prob-hero-solver-pill"
              title={
                report.method === 'exact'
                  ? 'Exact combinatorial minimax evaluation'
                  : 'Seeded Monte Carlo Information-Set simulation'
              }
            >
              {solverText}
            </span>

            <button
              type="button"
              className="btn btn-xs prob-hero-stealth-toggle"
              onClick={onToggleStealthHud}
              aria-pressed={false}
              title="Switch to low-glare monochrome Stealth HUD"
            >
              Stealth
            </button>
          </div>
        </div>

        {/* Big Tabular Matchup Figures */}
        <div className="prob-hero-matchup">
          <div className="prob-hero-figure prob-hero-figure-me">
            <span className="prob-hero-who">Yo</span>
            <span className="prob-hero-pct">{mePctRounded}%</span>
          </div>

          <span className="prob-hero-vs" aria-hidden="true">
            vs
          </span>

          <div className="prob-hero-figure prob-hero-figure-opp">
            <span className="prob-hero-who">Rival</span>
            <span className="prob-hero-pct">{oppPctRounded}%</span>
          </div>
        </div>

        {/* Bold Animated Emerald / Crimson Split Progress Bar */}
        <div
          className="prob-hero-bar-track"
          role="progressbar"
          aria-valuenow={mePctRounded}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Yo ${mePctRounded}% vs Rival ${oppPctRounded}% Truco win probability`}
        >
          <div
            className="prob-hero-bar-fill"
            style={{ inlineSize: `${mePctExact}%` }}
          />
          <div
            className="prob-hero-bar-needle"
            style={{ insetInlineStart: `${mePctExact}%` }}
            aria-hidden="true"
          />
          <div className="prob-hero-bar-midline" aria-hidden="true" />
        </div>

        {/* 1-Tap NO MENTIROSO / MENTIROSO Bayesian Profile Toggle */}
        <div className="prob-hero-profile-row">
          <button
            type="button"
            className="prob-hero-profile-btn"
            data-profile={handState.opponentProfile}
            aria-pressed={isBluffer}
            onClick={onToggleProfile}
            aria-label={`Opponent profile: ${profileLabel}. Tap to switch to ${altProfileLabel} (${altProbPct}%).`}
          >
            <span className="prob-hero-profile-main">
              <span className="prob-hero-profile-dot" aria-hidden="true" />
              <span className="prob-hero-profile-label">{profileLabel}</span>
              <span className="prob-hero-profile-swap" aria-hidden="true">
                ⇄
              </span>
            </span>

            {report.bayesianActive ? (
              <span className="prob-hero-delta-chip">
                Δ {formatSignedDelta(deltaVsRaw)}
              </span>
            ) : (
              <span className="prob-hero-prior-chip">Tap to toggle</span>
            )}
          </button>

          {report.bayesianActive && (
            <div className="prob-hero-bayes-meta">
              <span>Raw {Math.round(rawPct)}%</span>
              <span aria-hidden="true">·</span>
              <span>
                {altProfileLabel} {altProbPct}%
              </span>
            </div>
          )}
        </div>

        {/* Evidence Conflict Alert (if declared Envido contradicts played cards) */}
        {report.evidenceConflict && (
          <div className="prob-hero-banner" data-tone="NO_QUIERO" role="status">
            <span className="prob-hero-banner-badge">CONFLICT</span>
            <span className="prob-hero-banner-text">
              Declared Envido conflicts with played cards — reverted to card-only prior.
            </span>
          </div>
        )}

        {/* Pot-Odds QUIERO / NO QUIERO Banner + Resolved Hand 1-Click Award */}
        {resolvedWinner !== null ? (
          <div
            className="prob-hero-banner prob-hero-banner-resolved"
            data-tone={resolvedWinner === 'me' ? 'QUIERO' : 'NO_QUIERO'}
          >
            <div className="prob-hero-banner-content">
              <span className="prob-hero-banner-badge">
                {resolvedWinner === 'me' ? 'YO WON' : 'RIVAL WON'}
              </span>
              <span className="prob-hero-banner-text">{advice.summary}</span>
            </div>

            <button
              type="button"
              className="btn btn-gold prob-hero-award-btn"
              onClick={() =>
                onAwardTrucoAndNext(resolvedWinner, trucoStakes.activePoints)
              }
            >
              Award +{trucoStakes.activePoints} &amp; Next Hand
            </button>
          </div>
        ) : showPotOddsCall ? (
          <div className="prob-hero-banner" data-tone={advice.action}>
            <div className="prob-hero-banner-content">
              <span className="prob-hero-banner-badge">
                {advice.action === 'QUIERO' ? 'QUIERO' : 'NO QUIERO'}
              </span>
              <div className="prob-hero-banner-copy">
                <span className="prob-hero-banner-text">{advice.summary}</span>
                {advice.breakEvenProb !== null &&
                  advice.expectedNetPoints !== null && (
                    <span className="prob-hero-pot-meta">
                      {advice.callContext === 'envido' ? 'Envido' : 'Truco'} Pot Odds ·
                      Break-even {(advice.breakEvenProb * 100).toFixed(1)}% · Net EV{' '}
                      {advice.expectedNetPoints >= 0 ? '+' : ''}
                      {advice.expectedNetPoints.toFixed(2)} pts
                    </span>
                  )}
              </div>
            </div>
          </div>
        ) : (
          <div
            className="prob-hero-banner prob-hero-banner-quiet"
            data-tone={advice.action}
          >
            <div className="prob-hero-banner-content">
              <span className="prob-hero-banner-badge">
                {advice.action === 'VALUE' ? 'VALUE' : 'ODDS'}
              </span>
              <span className="prob-hero-banner-text">{advice.summary}</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
