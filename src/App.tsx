import type { CSSProperties } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CallsAndProfile } from './components/CallsAndProfile';
import { CoverOverlay } from './components/CoverOverlay';
import { DeckPicker } from './components/DeckPicker';
import { DrawerSection } from './components/DrawerSection';
import { GlanceBar, formatShortCardLabel } from './components/GlanceBar';
import { HeaderBar } from './components/HeaderBar';
import { MathModal } from './components/MathModal';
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
import {
  loadPersistedScoreboard,
  loadPersistedSession,
  savePersistedScoreboard,
  savePersistedSession,
} from './engine/persistence';
import { calculateProbabilities } from './engine/probability';
import { formatAssignmentTarget, getNextTurn } from './engine/rules';
import type {
  AssignmentTarget,
  CardIndex,
  EnvidoCallState,
  HandState,
  Player,
  ScoreboardState,
  Suit,
  TrucoCallState,
} from './engine/types';
import {
  type LayoutModePreference,
  useFoldablePosture,
} from './hooks/useFoldablePosture';

export function App() {
  const initialSessionRef = useRef<ReturnType<typeof loadPersistedSession> | null>(
    null
  );
  if (initialSessionRef.current === null) {
    initialSessionRef.current = loadPersistedSession();
  }
  const initialSession = initialSessionRef.current;

  const [handState, setHandState] = useState<HandState>(
    () => initialSession.handState
  );
  const [handHistory, setHandHistory] = useState<HandState[]>(
    () => initialSession.handHistory
  );
  const [scoreboard, setScoreboard] = useState<ScoreboardState>(
    loadPersistedScoreboard
  );
  const [manualTarget, setManualTarget] = useState<AssignmentTarget | null>(null);

  const [layoutPref, setLayoutPref] = useState<LayoutModePreference>(
    () => initialSession.uiPrefs.layoutPref
  );
  const { hardware, effectiveMode } = useFoldablePosture(layoutPref);

  const [hideCards, setHideCards] = useState<boolean>(
    () => initialSession.uiPrefs.hideCards ?? effectiveMode !== 'standard'
  );
  const prevEffectiveModeRef = useRef(effectiveMode);
  const [isPeeking, setIsPeeking] = useState<boolean>(false);
  const peekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const peekDownAtRef = useRef<number>(0);
  const peekSourceRef = useRef<'hold' | 'timed' | null>(null);

  const [stealthHud, setStealthHud] = useState<boolean>(
    () => initialSession.uiPrefs.stealthHud
  );
  const [coverMode, setCoverMode] = useState<boolean>(
    () => initialSession.uiPrefs.coverMode
  );
  const [flipPublicPane, setFlipPublicPane] = useState<boolean>(
    () => initialSession.uiPrefs.flipPublicPane
  );
  const [selectedSuit, setSelectedSuit] = useState<Suit>(
    () => initialSession.uiPrefs.selectedSuit
  );
  const [mathModalOpen, setMathModalOpen] = useState<boolean>(false);

  const [isWideDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia?.('(min-width: 920px)').matches ?? false
      : false
  );

  const clearPeekImmediate = useCallback(() => {
    if (peekTimerRef.current !== null) {
      clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
    peekSourceRef.current = null;
    setIsPeeking(false);
  }, []);

  const handlePeekStart = useCallback(() => {
    if (peekTimerRef.current !== null) {
      clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
    peekDownAtRef.current = Date.now();
    // If already timed-peeking, keep source so quick tap in handleTimedPeek can toggle off cleanly
    if (peekSourceRef.current !== 'timed') {
      peekSourceRef.current = 'hold';
    }
    setIsPeeking(true);
  }, []);

  const handlePeekEnd = useCallback(() => {
    const elapsed = Date.now() - peekDownAtRef.current;
    if (peekSourceRef.current === 'hold' && elapsed >= 220) {
      clearPeekImmediate();
    }
  }, [clearPeekImmediate]);

  const handleTimedPeek = useCallback(() => {
    const elapsed = Date.now() - peekDownAtRef.current;
    if (peekSourceRef.current === 'hold' && elapsed >= 220) {
      // Just released from a press-and-hold; stay closed.
      return;
    }
    if (peekSourceRef.current === 'timed') {
      clearPeekImmediate();
      return;
    }
    if (peekTimerRef.current !== null) {
      clearTimeout(peekTimerRef.current);
    }
    peekSourceRef.current = 'timed';
    setIsPeeking(true);
    peekTimerRef.current = setTimeout(() => {
      peekTimerRef.current = null;
      peekSourceRef.current = null;
      setIsPeeking(false);
    }, 3000);
  }, [clearPeekImmediate]);

  useEffect(() => {
    return () => {
      if (peekTimerRef.current !== null) {
        clearTimeout(peekTimerRef.current);
      }
    };
  }, []);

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

  // Persist scoreboard state across F5 / browser reload
  useEffect(() => {
    savePersistedScoreboard(scoreboard);
  }, [scoreboard]);

  // Persist current hand, undo history, and UI/privacy prefs across F5 / browser reload
  useEffect(() => {
    savePersistedSession({
      handState,
      handHistory,
      uiPrefs: {
        layoutPref,
        hideCards,
        stealthHud,
        coverMode,
        flipPublicPane,
        selectedSuit,
      },
    });
  }, [
    handState,
    handHistory,
    layoutPref,
    hideCards,
    stealthHud,
    coverMode,
    flipPublicPane,
    selectedSuit,
  ]);

  // Snap back to masked cards on window blur or tab switch
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) clearPeekImmediate();
    };
    window.addEventListener('blur', clearPeekImmediate);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', clearPeekImmediate);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [clearPeekImmediate]);

  // Escape shortcut toggles Panic Cover Mode when modal isn't open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !mathModalOpen) {
        setCoverMode((prev) => !prev);
        clearPeekImmediate();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mathModalOpen, clearPeekImmediate]);

  const activeTarget = useMemo(
    () => manualTarget ?? getNextAutoTarget(handState),
    [manualTarget, handState]
  );

  const report = useMemo(
    () => calculateProbabilities(handState, scoreboard),
    [handState, scoreboard]
  );

  const updateHandWithHistory = useCallback(
    (updater: (prev: HandState) => HandState) => {
      setHandState((prev) => {
        const next = updater(prev);
        if (next !== prev) {
          setHandHistory((hist) => [...hist.slice(-14), prev]);
        }
        return next;
      });
    },
    []
  );

  const handleUndoHand = useCallback(() => {
    setHandHistory((hist) => {
      if (hist.length === 0) return hist;
      const previous = hist[hist.length - 1]!;
      setHandState(previous);
      setManualTarget(null);
      return hist.slice(0, -1);
    });
  }, []);

  const handleAssignCard = useCallback(
    (cardIndex: CardIndex) => {
      const target = manualTarget ?? getNextAutoTarget(handState);
      if (!target) return;

      if (target.kind === 'myHand') {
        updateHandWithHistory((prev) => {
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
        updateHandWithHistory((prev) =>
          assignCardToTrick(prev, target.trickIndex, target.player, cardIndex)
        );
        setManualTarget(null);
      }
    },
    [manualTarget, handState, updateHandWithHistory]
  );

  const handleRemoveCard = useCallback(
    (cardIndex: CardIndex) => {
      updateHandWithHistory((prev) => removeCardEverywhere(prev, cardIndex));
    },
    [updateHandWithHistory]
  );

  const handleClearMyHandSlot = useCallback(
    (slotIndex: 0 | 1 | 2) => {
      updateHandWithHistory((prev) => clearMyHandSlot(prev, slotIndex));
      setManualTarget({ kind: 'myHand', slotIndex });
    },
    [updateHandWithHistory]
  );

  const handleClearTrickSlot = useCallback(
    (trickIndex: 0 | 1 | 2, player: Player) => {
      updateHandWithHistory((prev) => clearTrickSlot(prev, trickIndex, player));
      setManualTarget({ kind: 'trick', trickIndex, player });
    },
    [updateHandWithHistory]
  );

  const handleQuickPlayFromHand = useCallback(
    (cardIndex: CardIndex) => {
      const nextTurn = getNextTurn(handState);
      if (!nextTurn || nextTurn.player !== 'me') return;
      updateHandWithHistory((prev) =>
        assignCardToTrick(prev, nextTurn.trickIndex, 'me', cardIndex)
      );
      setManualTarget(null);
    },
    [handState, updateHandWithHistory]
  );

  const handleNewHand = useCallback(() => {
    setHandState((prev) => {
      const nextMano: Player = prev.mano === 'me' ? 'opponent' : 'me';
      const fresh = createInitialHandState(nextMano);
      fresh.opponentProfile = prev.opponentProfile;
      return fresh;
    });
    setHandHistory([]);
    setManualTarget(null);
    clearPeekImmediate();
  }, [clearPeekImmediate]);

  const handleResetHand = useCallback(() => {
    setHandState((prev) => {
      const fresh = createInitialHandState(prev.mano);
      fresh.opponentProfile = prev.opponentProfile;
      return fresh;
    });
    setHandHistory([]);
    setManualTarget(null);
    clearPeekImmediate();
  }, [clearPeekImmediate]);

  const handleToggleMano = useCallback(() => {
    setHandState((prev) => ({
      ...prev,
      mano: prev.mano === 'me' ? 'opponent' : 'me',
    }));
  }, []);

  const handleToggleProfile = useCallback(() => {
    setHandState((prev) => ({
      ...prev,
      opponentProfile:
        prev.opponentProfile === 'honest' ? 'bluffer' : 'honest',
    }));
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

  // Live concise summary strings for collapsible drawers
  const padMeta = `→ ${formatAssignmentTarget(activeTarget)}`;
  const trucoTxt =
    handState.truco.level === 'none'
      ? 'Truco 1'
      : handState.truco.level.replace('_', ' ');
  const envTxt =
    handState.envido.level === 'none'
      ? 'No Env'
      : handState.envido.level.replace('_', ' ');
  const callsMeta = `${trucoTxt} · ${envTxt}`;
  const topThreat = report.topThreats[0];
  const threatsMeta = topThreat
    ? `Top ${formatShortCardLabel(topThreat.cardIndex)} ${Math.round(topThreat.probability * 100)}%`
    : `Raw ${Math.round(report.trucoRawWinProb * 100)}%`;
  const scoreMeta = `${scoreboard.meName} ${scoreboard.me} – ${scoreboard.opponent} ${scoreboard.opponentName}`;

  const renderCardPadDrawer = (openByDefault = true) => (
    <DrawerSection
      title="Card Picker"
      meta={padMeta}
      metaTone="gold"
      defaultOpen={openByDefault}
    >
      <DeckPicker
        handState={handState}
        activeTarget={activeTarget}
        manualTarget={manualTarget}
        selectedSuit={selectedSuit}
        onSelectSuit={setSelectedSuit}
        onSetManualTarget={setManualTarget}
        onAssignCard={handleAssignCard}
        onRemoveCard={handleRemoveCard}
        onUndoHand={handleUndoHand}
        canUndoHand={handHistory.length > 0}
        hideCards={hideCards}
        isPeeking={isPeeking}
      />
    </DrawerSection>
  );

  const renderCallsDrawer = (openByDefault = false) => (
    <DrawerSection title="Calls & Mentiroso" meta={callsMeta} defaultOpen={openByDefault}>
      <CallsAndProfile
        handState={handState}
        report={report}
        onChangeProfile={(profile) =>
          setHandState((prev) => ({ ...prev, opponentProfile: profile }))
        }
        onChangeEnvido={handleChangeEnvido}
        onChangeTruco={handleChangeTruco}
        embedded
      />
    </DrawerSection>
  );

  const renderThreatsDrawer = () => (
    <DrawerSection title="Threats & Odds Breakdown" meta={threatsMeta} defaultOpen={false}>
      <ThreatPanel report={report} embedded />
    </DrawerSection>
  );

  const renderScoreboardDrawer = (openByDefault = false) => (
    <DrawerSection
      title="Contador de Truco"
      meta={scoreMeta}
      metaTone="gold"
      defaultOpen={openByDefault}
    >
      <TrucoScoreboard
        scoreboard={scoreboard}
        handState={handState}
        onAddPoints={handleAddPoints}
        onSetTarget={handleSetTarget}
        onRename={handleRename}
        onUndo={handleUndoScore}
        onResetScore={handleResetScore}
        embedded
      />
    </DrawerSection>
  );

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
            onToggleMano={handleToggleMano}
            onNewHand={handleNewHand}
            onResetHand={handleResetHand}
            layoutPref={layoutPref}
            effectiveLayout={effectiveMode}
            hardware={hardware}
            onChangeLayoutPref={setLayoutPref}
            hideCards={hideCards}
            onToggleHideCards={() => {
              setHideCards((v) => !v);
              clearPeekImmediate();
            }}
            stealthHud={stealthHud}
            onToggleStealthHud={() => setStealthHud((v) => !v)}
            onEnableCover={() => {
              setCoverMode(true);
              clearPeekImmediate();
            }}
            onOpenMath={() => setMathModalOpen(true)}
          />

          <div className="standard-grid">
            <div className="standard-col">
              <GlanceBar
                handState={handState}
                scoreboard={scoreboard}
                report={report}
                activeTarget={activeTarget}
                onSelectTarget={setManualTarget}
                onClearMyHandSlot={handleClearMyHandSlot}
                onClearTrickSlot={handleClearTrickSlot}
                onQuickPlayFromHand={handleQuickPlayFromHand}
                onToggleProfile={handleToggleProfile}
                onAwardTrucoAndNext={handleAwardTrucoAndNext}
                stealthHud={stealthHud}
                onToggleStealthHud={() => setStealthHud((v) => !v)}
                hideCards={hideCards}
                isPeeking={isPeeking}
                onPeekStart={handlePeekStart}
                onPeekEnd={handlePeekEnd}
                onTimedPeek={handleTimedPeek}
              />

              {renderCardPadDrawer(true)}
            </div>

            <div className="standard-col">
              {renderCallsDrawer(isWideDesktop)}
              {renderScoreboardDrawer(isWideDesktop)}
              {renderThreatsDrawer()}
            </div>
          </div>
        </main>
      ) : (
        <>
          {/* PUBLIC PANE: Strictly public scoreboard + face-up table tricks */}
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
                compact
                flipped={effectiveMode === 'flex' ? flipPublicPane : undefined}
                onToggleFlip={
                  effectiveMode === 'flex'
                    ? () => setFlipPublicPane((v) => !v)
                    : undefined
                }
              />

              <GlanceBar
                handState={handState}
                scoreboard={scoreboard}
                report={report}
                activeTarget={activeTarget}
                onSelectTarget={setManualTarget}
                onClearMyHandSlot={handleClearMyHandSlot}
                onClearTrickSlot={handleClearTrickSlot}
                onQuickPlayFromHand={handleQuickPlayFromHand}
                onToggleProfile={handleToggleProfile}
                onAwardTrucoAndNext={handleAwardTrucoAndNext}
                stealthHud={stealthHud}
                onToggleStealthHud={() => setStealthHud((v) => !v)}
                hideCards={hideCards}
                isPeeking={isPeeking}
                onPeekStart={handlePeekStart}
                onPeekEnd={handlePeekEnd}
                onTimedPeek={handleTimedPeek}
                showPrivateHand={false}
                showPublicTable
                readOnlyPublic
              />
            </div>
          </section>

          {/* PHYSICAL HINGE BUFFER */}
          <div className="fold-hinge" aria-hidden="true">
            <span>{effectiveMode === 'flex' ? 'Fold Hinge' : 'Hinge'}</span>
          </div>

          {/* PRIVATE PANE: Compact Header + GlanceBar + Collapsible Drawers */}
          <main className="fold-private-pane" aria-label="Private Controls Pane">
            <div className="fold-private-inner">
              <HeaderBar
                mano={handState.mano}
                onToggleMano={handleToggleMano}
                onNewHand={handleNewHand}
                onResetHand={handleResetHand}
                layoutPref={layoutPref}
                effectiveLayout={effectiveMode}
                hardware={hardware}
                onChangeLayoutPref={setLayoutPref}
                hideCards={hideCards}
                onToggleHideCards={() => {
                  setHideCards((v) => !v);
                  clearPeekImmediate();
                }}
                stealthHud={stealthHud}
                onToggleStealthHud={() => setStealthHud((v) => !v)}
                onEnableCover={() => {
                  setCoverMode(true);
                  clearPeekImmediate();
                }}
                onOpenMath={() => setMathModalOpen(true)}
              />

              <GlanceBar
                handState={handState}
                scoreboard={scoreboard}
                report={report}
                activeTarget={activeTarget}
                onSelectTarget={setManualTarget}
                onClearMyHandSlot={handleClearMyHandSlot}
                onClearTrickSlot={handleClearTrickSlot}
                onQuickPlayFromHand={handleQuickPlayFromHand}
                onToggleProfile={handleToggleProfile}
                onAwardTrucoAndNext={handleAwardTrucoAndNext}
                stealthHud={stealthHud}
                onToggleStealthHud={() => setStealthHud((v) => !v)}
                hideCards={hideCards}
                isPeeking={isPeeking}
                onPeekStart={handlePeekStart}
                onPeekEnd={handlePeekEnd}
                onTimedPeek={handleTimedPeek}
              />

              {renderCardPadDrawer(true)}
              {renderCallsDrawer(false)}
              {renderThreatsDrawer()}
            </div>
          </main>
        </>
      )}

      <MathModal open={mathModalOpen} onClose={() => setMathModalOpen(false)} />
    </div>
  );
}

export default App;
