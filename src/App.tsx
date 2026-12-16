import type { CSSProperties } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CallsAndProfile } from './components/CallsAndProfile';
import { CoverOverlay } from './components/CoverOverlay';
import { DeckPicker } from './components/DeckPicker';
import { HandAndTable } from './components/HandAndTable';
import { HeaderBar } from './components/HeaderBar';
import { MathModal } from './components/MathModal';
import { ProbabilityHero } from './components/ProbabilityHero';
import { ThreatPanel } from './components/ThreatPanel';
import { TrucoScoreboard } from './components/TrucoScoreboard';
import {
  assignCardToMyHand,
  assignCardToTrick,
  clearMyHandSlot,
  clearTrickSlot,
  createInitialHandState,
  getNextAutoTarget,
  removeCardEverywhere,
} from './engine/handState';
import { calculateProbabilities } from './engine/probability';
import { getNextTurn } from './engine/rules';
import type {
  AssignmentTarget,
  CardIndex,
  EnvidoCallState,
  HandState,
  OpponentProfile,
  Player,
  ScoreboardState,
  TrucoCallState,
} from './engine/types';
import {
  type LayoutModePreference,
  useFoldablePosture,
} from './hooks/useFoldablePosture';

const SCOREBOARD_STORAGE_KEY = 'truco-retruco-scoreboard-v1';

const DEFAULT_SCOREBOARD: ScoreboardState = {
  me: 0,
  opponent: 0,
  target: 30,
  meName: 'Yo',
  opponentName: 'Rival',
  history: [],
};

function loadScoreboard(): ScoreboardState {
  if (typeof window === 'undefined') return DEFAULT_SCOREBOARD;
  try {
    const raw = window.localStorage.getItem(SCOREBOARD_STORAGE_KEY);
    if (!raw) return DEFAULT_SCOREBOARD;
    const parsed = JSON.parse(raw) as Partial<ScoreboardState>;
    const target = parsed.target === 15 ? 15 : 30;
    return {
      me: typeof parsed.me === 'number' ? Math.max(0, Math.min(target, parsed.me)) : 0,
      opponent:
        typeof parsed.opponent === 'number'
          ? Math.max(0, Math.min(target, parsed.opponent))
          : 0,
      target,
      meName:
        typeof parsed.meName === 'string' && parsed.meName.trim().length > 0
          ? parsed.meName
          : 'Yo',
      opponentName:
        typeof parsed.opponentName === 'string' && parsed.opponentName.trim().length > 0
          ? parsed.opponentName
          : 'Rival',
      history: Array.isArray(parsed.history) ? parsed.history.slice(-30) : [],
    };
  } catch {
    return DEFAULT_SCOREBOARD;
  }
}

export function App() {
  const [handState, setHandState] = useState<HandState>(() =>
    createInitialHandState('me')
  );
  const [scoreboard, setScoreboard] = useState<ScoreboardState>(loadScoreboard);
  const [manualTarget, setManualTarget] = useState<AssignmentTarget | null>(null);

  const [layoutPref, setLayoutPref] = useState<LayoutModePreference>('auto');
  const { hardware, effectiveMode } = useFoldablePosture(layoutPref);

  const [hideCards, setHideCards] = useState<boolean>(
    () => effectiveMode !== 'standard'
  );
  const prevEffectiveModeRef = useRef(effectiveMode);
  const [isPeeking, setIsPeeking] = useState<boolean>(false);
  const [stealthHud, setStealthHud] = useState<boolean>(false);
  const [coverMode, setCoverMode] = useState<boolean>(false);
  const [flipPublicPane, setFlipPublicPane] = useState<boolean>(false);
  const [privateTab, setPrivateTab] = useState<'hand' | 'calls'>('hand');
  const [mathModalOpen, setMathModalOpen] = useState<boolean>(false);

  // Auto-enable card masking whenever entering a foldable split posture
  useEffect(() => {
    if (
      prevEffectiveModeRef.current === 'standard' &&
      effectiveMode !== 'standard'
    ) {
      setHideCards(true);
    }
    if (effectiveMode !== 'flex') {
      setFlipPublicPane(false);
    }
    prevEffectiveModeRef.current = effectiveMode;
  }, [effectiveMode]);

  // Persist scoreboard state
  useEffect(() => {
    try {
      window.localStorage.setItem(
        SCOREBOARD_STORAGE_KEY,
        JSON.stringify(scoreboard)
      );
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [scoreboard]);

  // Automatically enable card masking when switching into foldable Flex or Book posture
  const handleChangeLayoutPref = useCallback(
    (pref: LayoutModePreference) => {
      setLayoutPref(pref);
      const nextEffective = pref === 'auto' ? hardware.detectedMode : pref;
      if (nextEffective !== 'standard') {
        setHideCards(true);
      }
      if (nextEffective !== 'flex') {
        setFlipPublicPane(false);
      }
    },
    [hardware.detectedMode]
  );

  // Always snap back to masked cards on window blur or tab switch
  useEffect(() => {
    const clearPeek = () => setIsPeeking(false);
    const onVisibility = () => {
      if (document.hidden) setIsPeeking(false);
    };
    window.addEventListener('blur', clearPeek);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', clearPeek);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Escape shortcut toggles Panic Cover Mode when modal isn't open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !mathModalOpen) {
        setCoverMode((prev) => !prev);
        setIsPeeking(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mathModalOpen]);

  const activeTarget = useMemo(
    () => manualTarget ?? getNextAutoTarget(handState),
    [manualTarget, handState]
  );

  const report = useMemo(
    () => calculateProbabilities(handState, scoreboard),
    [handState, scoreboard]
  );

  const handleAssignCard = useCallback(
    (cardIndex: CardIndex) => {
      const target = manualTarget ?? getNextAutoTarget(handState);
      if (!target) return;

      if (target.kind === 'myHand') {
        setHandState((prev) => {
          const updated = assignCardToMyHand(prev, target.slotIndex, cardIndex);
          if (manualTarget?.kind === 'myHand') {
            const nextEmpty = updated.myHand.findIndex((c) => c === null);
            if (nextEmpty >= 0) {
              setManualTarget({
                kind: 'myHand',
                slotIndex: nextEmpty as 0 | 1 | 2,
              });
            } else {
              setManualTarget(null);
            }
          }
          return updated;
        });
      } else {
        setHandState((prev) =>
          assignCardToTrick(prev, target.trickIndex, target.player, cardIndex)
        );
        setManualTarget(null);
      }
    },
    [manualTarget, handState]
  );

  const handleRemoveCard = useCallback((cardIndex: CardIndex) => {
    setHandState((prev) => removeCardEverywhere(prev, cardIndex));
  }, []);

  const handleClearMyHandSlot = useCallback((slotIndex: 0 | 1 | 2) => {
    setHandState((prev) => clearMyHandSlot(prev, slotIndex));
    setManualTarget({ kind: 'myHand', slotIndex });
  }, []);

  const handleClearTrickSlot = useCallback(
    (trickIndex: 0 | 1 | 2, player: Player) => {
      setHandState((prev) => clearTrickSlot(prev, trickIndex, player));
      setManualTarget({ kind: 'trick', trickIndex, player });
    },
    []
  );

  const handleQuickPlayFromHand = useCallback(
    (cardIndex: CardIndex) => {
      const nextTurn = getNextTurn(handState);
      if (!nextTurn || nextTurn.player !== 'me') return;
      setHandState((prev) =>
        assignCardToTrick(prev, nextTurn.trickIndex, 'me', cardIndex)
      );
      setManualTarget(null);
    },
    [handState]
  );

  const handleNewHand = useCallback(() => {
    setHandState((prev) => {
      const nextMano: Player = prev.mano === 'me' ? 'opponent' : 'me';
      const fresh = createInitialHandState(nextMano);
      fresh.opponentProfile = prev.opponentProfile;
      return fresh;
    });
    setManualTarget(null);
    setIsPeeking(false);
  }, []);

  const handleResetHand = useCallback(() => {
    setHandState((prev) => {
      const fresh = createInitialHandState(prev.mano);
      fresh.opponentProfile = prev.opponentProfile;
      return fresh;
    });
    setManualTarget(null);
    setIsPeeking(false);
  }, []);

  const handleChangeMano = useCallback((mano: Player) => {
    setHandState((prev) => ({ ...prev, mano }));
  }, []);

  const handleChangeProfile = useCallback((opponentProfile: OpponentProfile) => {
    setHandState((prev) => ({ ...prev, opponentProfile }));
  }, []);

  const handleChangeEnvido = useCallback((patch: Partial<EnvidoCallState>) => {
    setHandState((prev) => ({
      ...prev,
      envido: { ...prev.envido, ...patch },
    }));
  }, []);

  const handleChangeTruco = useCallback((patch: Partial<TrucoCallState>) => {
    setHandState((prev) => ({
      ...prev,
      truco: { ...prev.truco, ...patch },
    }));
  }, []);

  const handleAddPoints = useCallback(
    (player: Player, delta: number, reason: string) => {
      setScoreboard((prev) => {
        const nextMe =
          player === 'me'
            ? Math.max(0, Math.min(prev.target, prev.me + delta))
            : prev.me;
        const nextOpp =
          player === 'opponent'
            ? Math.max(0, Math.min(prev.target, prev.opponent + delta))
            : prev.opponent;

        if (nextMe === prev.me && nextOpp === prev.opponent) return prev;

        return {
          ...prev,
          me: nextMe,
          opponent: nextOpp,
          history: [
            ...prev.history.slice(-29),
            {
              id: `${Date.now()}-${Math.random()}`,
              player,
              delta,
              reason,
              meAfter: nextMe,
              opponentAfter: nextOpp,
            },
          ],
        };
      });
    },
    []
  );

  const handleSetTarget = useCallback((target: 15 | 30) => {
    setScoreboard((prev) => ({
      ...prev,
      target,
      me: Math.min(target, prev.me),
      opponent: Math.min(target, prev.opponent),
    }));
  }, []);

  const handleRename = useCallback((player: Player, name: string) => {
    setScoreboard((prev) => ({
      ...prev,
      meName: player === 'me' ? name : prev.meName,
      opponentName: player === 'opponent' ? name : prev.opponentName,
    }));
  }, []);

  const handleUndoScore = useCallback(() => {
    setScoreboard((prev) => {
      if (prev.history.length === 0) return prev;
      const nextHistory = prev.history.slice(0, -1);
      const last = nextHistory[nextHistory.length - 1];
      return {
        ...prev,
        me: last ? last.meAfter : 0,
        opponent: last ? last.opponentAfter : 0,
        history: nextHistory,
      };
    });
  }, []);

  const handleResetScore = useCallback(() => {
    setScoreboard((prev) => ({
      ...prev,
      me: 0,
      opponent: 0,
      history: [],
    }));
  }, []);

  const handleAwardTrucoAndNext = useCallback(
    (winner: Player, pts: number) => {
      handleAddPoints(winner, pts, 'Truco hand won');
      handleNewHand();
    },
    [handleAddPoints, handleNewHand]
  );

  const shellVars: CSSProperties = {
    ...(hardware.topSegmentHeightPx !== null
      ? { '--seg-top-h': `${hardware.topSegmentHeightPx}px` }
      : {}),
    ...(hardware.verticalHingePx !== null
      ? { '--seg-hinge-h': `${Math.max(12, hardware.verticalHingePx)}px` }
      : {}),
    ...(hardware.leftSegmentWidthPx !== null
      ? { '--seg-left-w': `${hardware.leftSegmentWidthPx}px` }
      : {}),
    ...(hardware.horizontalHingePx !== null
      ? { '--seg-hinge-w': `${Math.max(14, hardware.horizontalHingePx)}px` }
      : {}),
  } as CSSProperties;

  const isFoldSplit = effectiveMode === 'flex' || effectiveMode === 'book';

  return (
    <div className="app-shell" data-layout={effectiveMode} style={shellVars}>
      {coverMode && (
        <CoverOverlay
          scoreboard={scoreboard}
          onAddPoints={handleAddPoints}
          onSetTarget={handleSetTarget}
          onRename={handleRename}
          onUndo={handleUndoScore}
          onResetScore={handleResetScore}
          onExitCover={() => setCoverMode(false)}
        />
      )}

      {!isFoldSplit ? (
        <main className="standard-container">
          <HeaderBar
            mano={handState.mano}
            onChangeMano={handleChangeMano}
            onNewHand={handleNewHand}
            onResetHand={handleResetHand}
            layoutPref={layoutPref}
            effectiveLayout={effectiveMode}
            hardware={hardware}
            onChangeLayoutPref={handleChangeLayoutPref}
            hideCards={hideCards}
            onToggleHideCards={() => setHideCards((v) => !v)}
            stealthHud={stealthHud}
            onToggleStealthHud={() => setStealthHud((v) => !v)}
            onEnableCover={() => setCoverMode(true)}
            onOpenMath={() => setMathModalOpen(true)}
          />

          <div className="standard-grid">
            <div className="standard-col">
              <ProbabilityHero
                report={report}
                handState={handState}
                stealthHud={stealthHud}
                onToggleStealthHud={() => setStealthHud((v) => !v)}
                onAwardTrucoAndNext={handleAwardTrucoAndNext}
              />

              <HandAndTable
                handState={handState}
                report={report}
                activeTarget={activeTarget}
                onSelectTarget={setManualTarget}
                onClearMyHandSlot={handleClearMyHandSlot}
                onClearTrickSlot={handleClearTrickSlot}
                onQuickPlayFromHand={handleQuickPlayFromHand}
                hideCards={hideCards}
                isPeeking={isPeeking}
                onPeekStart={() => setIsPeeking(true)}
                onPeekEnd={() => setIsPeeking(false)}
              />

              <DeckPicker
                handState={handState}
                activeTarget={activeTarget}
                manualTarget={manualTarget}
                onSetManualTarget={setManualTarget}
                onAssignCard={handleAssignCard}
                onRemoveCard={handleRemoveCard}
                hideCards={hideCards}
                isPeeking={isPeeking}
              />
            </div>

            <div className="standard-col">
              <CallsAndProfile
                handState={handState}
                report={report}
                onChangeProfile={handleChangeProfile}
                onChangeEnvido={handleChangeEnvido}
                onChangeTruco={handleChangeTruco}
              />

              <TrucoScoreboard
                scoreboard={scoreboard}
                handState={handState}
                onAddPoints={handleAddPoints}
                onSetTarget={handleSetTarget}
                onRename={handleRename}
                onUndo={handleUndoScore}
                onResetScore={handleResetScore}
              />

              <ThreatPanel report={report} />
            </div>
          </div>
        </main>
      ) : (
        <>
          {/* PUBLIC PANE: Strictly public table info + Contador de Truco */}
          <section
            className="fold-public-pane"
            data-flipped={effectiveMode === 'flex' && flipPublicPane ? 'true' : 'false'}
            aria-label="Public Table and Scoreboard Pane"
          >
            <div className="fold-public-inner">
              <TrucoScoreboard
                scoreboard={scoreboard}
                onAddPoints={handleAddPoints}
                onSetTarget={handleSetTarget}
                onRename={handleRename}
                onUndo={handleUndoScore}
                onResetScore={handleResetScore}
                publicOnly
                flipped={effectiveMode === 'flex' ? flipPublicPane : undefined}
                onToggleFlip={
                  effectiveMode === 'flex'
                    ? () => setFlipPublicPane((v) => !v)
                    : undefined
                }
              />

              <HandAndTable
                handState={handState}
                report={report}
                activeTarget={activeTarget}
                onSelectTarget={setManualTarget}
                onClearMyHandSlot={handleClearMyHandSlot}
                onClearTrickSlot={handleClearTrickSlot}
                onQuickPlayFromHand={handleQuickPlayFromHand}
                hideCards={hideCards}
                isPeeking={isPeeking}
                onPeekStart={() => setIsPeeking(true)}
                onPeekEnd={() => setIsPeeking(false)}
                showPrivateHand={false}
                showPublicTable
                readOnlyPublic
                compactTable
              />
            </div>
          </section>

          {/* PHYSICAL HINGE BUFFER */}
          <div className="fold-hinge" aria-hidden="true">
            <span>{effectiveMode === 'flex' ? 'Fold Hinge' : 'Hinge'}</span>
          </div>

          {/* PRIVATE PANE: Shielded hand, deck input, probabilities, & Mentiroso profile */}
          <main className="fold-private-pane" aria-label="Private Controls Pane">
            <div className="fold-private-inner">
              <HeaderBar
                mano={handState.mano}
                onChangeMano={handleChangeMano}
                onNewHand={handleNewHand}
                onResetHand={handleResetHand}
                layoutPref={layoutPref}
                effectiveLayout={effectiveMode}
                hardware={hardware}
                onChangeLayoutPref={handleChangeLayoutPref}
                hideCards={hideCards}
                onToggleHideCards={() => setHideCards((v) => !v)}
                stealthHud={stealthHud}
                onToggleStealthHud={() => setStealthHud((v) => !v)}
                onEnableCover={() => setCoverMode(true)}
                onOpenMath={() => setMathModalOpen(true)}
                compact
              />

              <ProbabilityHero
                report={report}
                handState={handState}
                stealthHud={stealthHud}
                onToggleStealthHud={() => setStealthHud((v) => !v)}
                onAwardTrucoAndNext={handleAwardTrucoAndNext}
              />

              <div className="fold-tabs" role="tablist" aria-label="Private Workspace Tabs">
                <button
                  type="button"
                  role="tab"
                  className={`btn ${privateTab === 'hand' ? 'btn-gold' : ''}`.trim()}
                  aria-selected={privateTab === 'hand'}
                  onClick={() => setPrivateTab('hand')}
                >
                  Hand &amp; Deck
                </button>
                <button
                  type="button"
                  role="tab"
                  className={`btn ${privateTab === 'calls' ? 'btn-gold' : ''}`.trim()}
                  aria-selected={privateTab === 'calls'}
                  onClick={() => setPrivateTab('calls')}
                >
                  Calls &amp; Mentiroso
                </button>
              </div>

              {privateTab === 'hand' ? (
                <>
                  <HandAndTable
                    handState={handState}
                    report={report}
                    activeTarget={activeTarget}
                    onSelectTarget={setManualTarget}
                    onClearMyHandSlot={handleClearMyHandSlot}
                    onClearTrickSlot={handleClearTrickSlot}
                    onQuickPlayFromHand={handleQuickPlayFromHand}
                    hideCards={hideCards}
                    isPeeking={isPeeking}
                    onPeekStart={() => setIsPeeking(true)}
                    onPeekEnd={() => setIsPeeking(false)}
                    showPrivateHand
                    showPublicTable
                    compactTable
                  />

                  <DeckPicker
                    handState={handState}
                    activeTarget={activeTarget}
                    manualTarget={manualTarget}
                    onSetManualTarget={setManualTarget}
                    onAssignCard={handleAssignCard}
                    onRemoveCard={handleRemoveCard}
                    hideCards={hideCards}
                    isPeeking={isPeeking}
                  />
                </>
              ) : (
                <>
                  <CallsAndProfile
                    handState={handState}
                    report={report}
                    onChangeProfile={handleChangeProfile}
                    onChangeEnvido={handleChangeEnvido}
                    onChangeTruco={handleChangeTruco}
                  />
                  <ThreatPanel report={report} />
                </>
              )}
            </div>
          </main>
        </>
      )}

      <MathModal open={mathModalOpen} onClose={() => setMathModalOpen(false)} />
    </div>
  );
}

export default App;
