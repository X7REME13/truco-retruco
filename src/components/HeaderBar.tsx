import type { Player } from '../engine/types';
import type {
  EffectiveLayoutMode,
  HardwarePosture,
  LayoutModePreference,
} from '../hooks/useFoldablePosture';

interface HeaderBarProps {
  mano: Player;
  onChangeMano: (mano: Player) => void;
  onNewHand: () => void;
  onResetHand: () => void;
  layoutPref: LayoutModePreference;
  effectiveLayout: EffectiveLayoutMode;
  hardware: HardwarePosture;
  onChangeLayoutPref: (pref: LayoutModePreference) => void;
  hideCards: boolean;
  onToggleHideCards: () => void;
  stealthHud: boolean;
  onToggleStealthHud: () => void;
  onEnableCover: () => void;
  onOpenMath: () => void;
  compact?: boolean;
}

export function HeaderBar({
  mano,
  onChangeMano,
  onNewHand,
  onResetHand,
  layoutPref,
  effectiveLayout,
  hardware,
  onChangeLayoutPref,
  hideCards,
  onToggleHideCards,
  stealthHud,
  onToggleStealthHud,
  onEnableCover,
  onOpenMath,
  compact = false,
}: HeaderBarProps) {
  const hardwareLabel =
    hardware.segmentAxis === 'vertical'
      ? 'Flex Fold Detected'
      : hardware.segmentAxis === 'horizontal'
        ? 'Book Fold Detected'
        : hardware.devicePosture === 'folded'
          ? 'Folded Posture'
          : null;

  return (
    <header className="header-bar">
      <div className="header-brand">
        <h1 className="header-title">Truco Retruco</h1>
        {hardwareLabel && <span className="hardware-badge">{hardwareLabel}</span>}
      </div>

      <div className="header-controls">
        <div className="segmented-group" role="group" aria-label="Who is Mano">
          <button
            type="button"
            className="btn-seg btn-seg-emerald"
            aria-pressed={mano === 'me'}
            onClick={() => onChangeMano('me')}
          >
            Yo soy Mano
          </button>
          <button
            type="button"
            className="btn-seg btn-seg-emerald"
            aria-pressed={mano === 'opponent'}
            onClick={() => onChangeMano('opponent')}
          >
            Rival es Mano
          </button>
        </div>

        <div className="segmented-group" role="group" aria-label="Foldable Layout Mode">
          {(['auto', 'standard', 'flex', 'book'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className="btn-seg"
              aria-pressed={layoutPref === mode}
              onClick={() => onChangeLayoutPref(mode)}
              title={
                mode === 'auto'
                  ? `Auto (active: ${effectiveLayout})`
                  : `${mode} layout`
              }
            >
              {mode === 'auto'
                ? 'Auto'
                : mode === 'standard'
                  ? 'Flat'
                  : mode === 'flex'
                    ? 'Flex'
                    : 'Book'}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn btn-privacy"
          aria-pressed={hideCards}
          onClick={onToggleHideCards}
          title="Mask my unplayed cards until held to peek"
        >
          {hideCards ? 'Cards Hidden' : 'Hide Cards'}
        </button>

        <button
          type="button"
          className="btn btn-privacy"
          aria-pressed={stealthHud}
          onClick={onToggleStealthHud}
          title="Collapse probability gauge into low-glare monochrome bar"
        >
          Stealth
        </button>

        <button
          type="button"
          className="btn btn-cover"
          onClick={onEnableCover}
          title="Instant decoy Contador de Truco (Esc)"
        >
          Cover
        </button>

        <button type="button" className="btn btn-gold" onClick={onNewHand}>
          New Hand
        </button>

        {!compact && (
          <button type="button" className="btn" onClick={onResetHand}>
            Reset
          </button>
        )}

        <button
          type="button"
          className="btn"
          onClick={onOpenMath}
          aria-label="Open probability math and rules guide"
        >
          Math
        </button>
      </div>
    </header>
  );
}
