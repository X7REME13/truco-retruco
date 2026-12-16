import { getCard } from '../engine/deck';
import type { ProbabilityReport } from '../engine/types';

interface ThreatPanelProps {
  report: ProbabilityReport;
  embedded?: boolean;
}

function fmtPct(p: number | null): string {
  if (p === null) return '—';
  return `${(p * 100).toFixed(1)}%`;
}

export function ThreatPanel({ report, embedded = false }: ThreatPanelProps) {
  const inner = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      <div className="prob-compare-grid">
        <div className="stat-chip">
          <span className="stat-chip-label">Solver</span>
          <span className="stat-chip-value">
            {report.method === 'exact'
              ? `Exact (${report.sampleCount.toLocaleString()})`
              : `MC (${report.sampleCount.toLocaleString()})`}
          </span>
        </div>
        <div className="stat-chip">
          <span className="stat-chip-label">Raw Card Odds</span>
          <span className="stat-chip-value">{fmtPct(report.trucoRawWinProb)}</span>
        </div>
        <div className="stat-chip">
          <span className="stat-chip-label">No Mentiroso</span>
          <span className="stat-chip-value">{fmtPct(report.trucoHonestWinProb)}</span>
        </div>
        <div className="stat-chip">
          <span className="stat-chip-label">Mentiroso</span>
          <span className="stat-chip-value">{fmtPct(report.trucoBlufferWinProb)}</span>
        </div>
      </div>

      <div>
        <div className="stat-chip-label" style={{ marginBlockEnd: '0.3rem' }}>
          Unseen Opponent Threats
        </div>
        <div className="threat-list">
          {report.topThreats.map((threat) => {
            const card = getCard(threat.cardIndex);
            const pct = threat.probability * 100;
            return (
              <div key={threat.cardIndex} className="threat-row">
                <span style={{ fontWeight: 700 }}>{card.shortLabel}</span>
                <div className="bar-track" aria-hidden="true">
                  <div
                    className="bar-fill-threat"
                    style={{ inlineSize: `${Math.min(100, pct)}%` }}
                  />
                </div>
                <span style={{ textAlign: 'end', color: 'var(--text-secondary)' }}>
                  {pct.toFixed(1)}%
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <div className="stat-chip-label" style={{ marginBlockEnd: '0.3rem' }}>
          Opponent Envido Distribution
        </div>
        <div className="threat-list">
          {report.opponentEnvidoBuckets.map((bucket) => {
            const pct = bucket.prob * 100;
            return (
              <div key={bucket.label} className="threat-row">
                <span style={{ color: 'var(--text-secondary)' }}>{bucket.label} pts</span>
                <div className="bar-track" aria-hidden="true">
                  <div
                    className="bar-fill-envido"
                    style={{ inlineSize: `${Math.min(100, pct)}%` }}
                  />
                </div>
                <span style={{ textAlign: 'end', color: 'var(--text-secondary)' }}>
                  {pct.toFixed(0)}%
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  if (embedded) return inner;

  return (
    <section className="panel-container" aria-label="Threats and Odds Breakdown">
      <div className="panel-card">{inner}</div>
    </section>
  );
}
