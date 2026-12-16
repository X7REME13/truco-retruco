import { getCard } from '../engine/deck';
import type { ProbabilityReport } from '../engine/types';

interface ThreatPanelProps {
  report: ProbabilityReport;
}

export function ThreatPanel({ report }: ThreatPanelProps) {
  return (
    <section className="panel-container" aria-label="Opponent Threats and Envido Distribution">
      <div className="panel-card">
        <h2 className="section-title">Unseen Opponent Threats</h2>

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

        <h3
          className="section-title"
          style={{ marginBlockStart: '0.35rem', fontSize: '0.76rem' }}
        >
          Opponent Envido Distribution
        </h3>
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
    </section>
  );
}
