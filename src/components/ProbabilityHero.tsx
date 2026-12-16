import { getTrucoStakes } from '../engine/rules';
import type { HandState, OpponentProfile, Player, ProbabilityReport } from '../engine/types';

interface ProbabilityHeroProps {
  report: ProbabilityReport;
  handState: HandState;
  stealthHud: boolean;
  onToggleStealthHud: () => void;
  onAwardTrucoAndNext: (winner: Player, pts: number) => void;
}

function fmtPct(p: number | null): string {
  if (p === null) return '—';
  return `${(p * 100).toFixed(1)}%`;
}

export function ProbabilityHero({
  report,
  handState,
  stealthHud,
  onToggleStealthHud,
  onAwardTrucoAndNext,
}: ProbabilityHeroProps) {
  const mePct = report.trucoWinProb * 100;
  const oppPct = (1 - report.trucoWinProb) * 100;
  const profileLabel: Record<OpponentProfile, string> = {
    honest: 'No Mentiroso',
    bluffer: 'Mentiroso',
  };

  if (stealthHud) {
    const shortAdvice =
      report.advice.action === 'QUIERO'
        ? 'Q'
        : report.advice.action === 'NO_QUIERO'
          ? 'NQ'
          : report.advice.action === 'VALUE'
            ? 'VAL'
            : '—';

    return (
      <section className="stealth-hud" aria-label="Stealth Probability Readout">
        <div className="stealth-metrics">
          <span>
            T <strong>{Math.round(mePct)}%</strong>
          </span>
          <span>
            E <strong>{report.envidoWinProb !== null ? `${Math.round(report.envidoWinProb * 100)}%` : '—'}</strong>
          </span>
          <span>
            Act <strong>{shortAdvice}</strong>
          </span>
          <span>
            {handState.opponentProfile === 'honest' ? 'NM' : 'M'}{' '}
            <strong>{report.bayesianActive ? 'ON' : 'RAW'}</strong>
          </span>
        </div>
        <button
          type="button"
          className="btn"
          style={{ padding: '0.15rem 0.45rem', fontSize: '0.7rem' }}
          onClick={onToggleStealthHud}
        >
          Full HUD
        </button>
      </section>
    );
  }

  const stakes = getTrucoStakes(handState.truco.level, handState.truco.status);

  return (
    <section className="panel-container" aria-label="Real-Time Win Probability">
      <div className="panel-card prob-hero">
        <div className="section-head">
          <h2 className="section-title">Win Probability</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
            <span className="pill">
              {report.method === 'exact'
                ? `Exact: ${report.sampleCount.toLocaleString()} hands`
                : `Monte Carlo: ${report.sampleCount.toLocaleString()}`}
            </span>
            {report.bayesianActive && (
              <span className="pill pill-gold">
                Bayes ({profileLabel[handState.opponentProfile]})
              </span>
            )}
          </div>
        </div>

        <div className="prob-main-row">
          <div className="prob-figure">
            <span className="prob-number prob-number-me">{mePct.toFixed(1)}%</span>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Yo Win Truco
            </span>
          </div>
          <div className="prob-figure">
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Rival
            </span>
            <span className="prob-number prob-number-opp">{oppPct.toFixed(1)}%</span>
          </div>
        </div>

        <div
          className="prob-bar-track"
          role="progressbar"
          aria-valuenow={Math.round(mePct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="My Truco win probability"
        >
          <div className="prob-bar-fill" style={{ inlineSize: `${mePct}%` }} />
        </div>

        <div className="prob-compare-grid">
          <div className="stat-chip">
            <span className="stat-chip-label">Envido Win %</span>
            <span className="stat-chip-value">{fmtPct(report.envidoWinProb)}</span>
          </div>
          <div className="stat-chip">
            <span className="stat-chip-label">Raw Card Odds</span>
            <span className="stat-chip-value">{fmtPct(report.trucoRawWinProb)}</span>
          </div>
          <div className="stat-chip">
            <span className="stat-chip-label">If No Mentiroso</span>
            <span className="stat-chip-value">{fmtPct(report.trucoHonestWinProb)}</span>
          </div>
          <div className="stat-chip">
            <span className="stat-chip-label">If Mentiroso</span>
            <span className="stat-chip-value">{fmtPct(report.trucoBlufferWinProb)}</span>
          </div>
        </div>

        {report.evidenceConflict && (
          <div className="advice-banner" data-action="NO_QUIERO">
            <span>
              Declared Envido conflicts with cards already played — using card-only prior.
            </span>
          </div>
        )}

        <div className="advice-banner" data-action={report.advice.action}>
          <div>
            <strong>{report.advice.summary}</strong>
            {report.advice.expectedNetPoints !== null && (
              <div style={{ fontSize: '0.74rem', opacity: 0.85 }}>
                Expected Net EV: {report.advice.expectedNetPoints >= 0 ? '+' : ''}
                {report.advice.expectedNetPoints.toFixed(2)} pts
              </div>
            )}
          </div>

          {report.handResolvedWinner !== null && (
            <button
              type="button"
              className="btn btn-gold"
              onClick={() =>
                onAwardTrucoAndNext(report.handResolvedWinner!, stakes.activePoints)
              }
            >
              Award +{stakes.activePoints} to{' '}
              {report.handResolvedWinner === 'me' ? 'Yo' : 'Rival'} &amp; Next Hand
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
