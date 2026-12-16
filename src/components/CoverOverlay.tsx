import type { Player, ScoreboardState } from '../engine/types';
import { TrucoScoreboard } from './TrucoScoreboard';

interface CoverOverlayProps {
  scoreboard: ScoreboardState;
  onAddPoints: (player: Player, delta: number, reason: string) => void;
  onSetTarget: (target: 15 | 30) => void;
  onRename: (player: Player, name: string) => void;
  onUndo: () => void;
  onResetScore: () => void;
  onExitCover: () => void;
}

export function CoverOverlay({
  scoreboard,
  onAddPoints,
  onSetTarget,
  onRename,
  onUndo,
  onResetScore,
  onExitCover,
}: CoverOverlayProps) {
  return (
    <div className="cover-overlay" role="dialog" aria-label="Contador de Truco">
      <div className="cover-inner">
        <button
          type="button"
          className="btn cover-unlock-btn"
          onClick={onExitCover}
          aria-label="Exit decoy scoreboard cover"
        >
          Back to Tracker
        </button>

        <TrucoScoreboard
          scoreboard={scoreboard}
          onAddPoints={onAddPoints}
          onSetTarget={onSetTarget}
          onRename={onRename}
          onUndo={onUndo}
          onResetScore={onResetScore}
          publicOnly
        />
      </div>
    </div>
  );
}
