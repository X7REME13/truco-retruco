import { useState } from 'react';
import type { Player } from '../engine/types';
import type {
  EffectiveLayoutMode,
  HardwarePosture,
  LayoutModePreference,
} from '../hooks/useFoldablePosture';

interface HeaderBarProps {
  mano: Player;
  onToggleMano: () => void;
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
}

export function HeaderBar({
  mano,
  onToggleMano,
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
}: HeaderBarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  const hardwareLabel =
    hardware.segmentAxis === 'vertical'
      ? 'Flex'
      : hardware.segmentAxis === 'horizontal'
        ? 'Book'
        : hardware.devicePosture === 'folded'
          ? 'Fold'
          : null;

  return (
    <header className="header-compact">
      <div className="header-row">
        <div className="header-brand">
          <h1 className="header-title-sm">Truco</h1>
          {hardwareLabel && <span className="hardware-badge">{hardwareLabel}</span>}
        </div>

        <div className="header-actions-row">
          <button
            type="button"
            className={`btn btn-xs ${mano === 'me' ? 'btn-mano-me' : 'btn-mano-opp'}`}
            onClick={onToggleMano}
            title="Tap to switch who is Mano"
          >
            Mano: {mano === 'me' ? 'Yo' : 'Rival'}
          </button>

          <button
            type="button"
            className="btn btn-xs btn-gold"
            onClick={onNewHand}
            title="Start next hand and rotate Mano"
          >
            + Hand
          </button>

          <button
            type="button"
            className="btn btn-xs btn-privacy"
            aria-pressed={hideCards}
            onClick={onToggleHideCards}
            title="Mask my unplayed cards"
          >
            {hideCards ? 'Hidden' : 'Hide'}
          </button>

          <button
            type="button"
            className="btn btn-xs btn-cover"
            onClick={onEnableCover}
            title="Instant decoy Contador de Truco (Esc)"
          >
            Cover
          </button>

          <button
            type="button"
            className="btn btn-xs"
            aria-expanded={settingsOpen}
            aria-label="Toggle layout and app settings"
            onClick={() => setSettingsOpen((v) => !v)}
          >
            ⚙
          </button>
        </div>
      </div>

      {settingsOpen && (
        <div className="header-settings-shelf" role="region" aria-label="Layout and App Settings">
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
            className="btn btn-xs btn-privacy"
            aria-pressed={stealthHud}
            onClick={onToggleStealthHud}
          >
            {stealthHud ? 'Stealth: ON' : 'Stealth HUD'}
          </button>

          <button
            type="button"
            className="btn btn-xs"
            onClick={() => {
              onResetHand();
              setSettingsOpen(false);
            }}
          >
            Reset Hand
          </button>

          <button
            type="button"
            className="btn btn-xs"
            onClick={() => {
              onOpenMath();
              setSettingsOpen(false);
            }}
          >
            Math &amp; Rules
          </button>
        </div>
      )}
    </header>
  );
}
