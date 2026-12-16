import type { CSSProperties } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BigProbHero } from './components/BigProbHero';
import { CallsDialogue } from './components/CallsDialogue';
import { CoverOverlay } from './components/CoverOverlay';
import { DragGhostCard } from './components/DragGhostCard';
import { DrawerSection } from './components/DrawerSection';
import { FullDeckGrid } from './components/FullDeckGrid';
import { HeaderBar } from './components/HeaderBar';
import { MathModal } from './components/MathModal';
import { MyHandDropZone } from './components/MyHandDropZone';
import { TableBoard } from './components/TableBoard';
import { ThreatPanel } from './components/ThreatPanel';
import { TrucoScoreboard } from './components/TrucoScoreboard';
import {
  describeEnvidoDialogue,
  describeTrucoDialogue,
} from './engine/callFlow';
import { getCard } from './engine/deck';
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
import { getNextTurn } from './engine/rules';
import type {
  AssignmentTarget,
  CardIndex,
  EnvidoCallState,
  HandState,
  Player,
  ScoreboardState,
  TrucoCallState,
} from './engine/types';
import { type DragSource, useCardDragDrop } from './hooks/useCardDragDrop';
import {
  type LayoutModePreference,
  useFoldablePosture,
} from './hooks/useFoldablePosture';

const NOOP_SELECT_TARGET = () => {};
const NOOP_CLEAR_TRICK = () => {};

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
  const persistedSuitRef = useRef(initialSession.uiPrefs.selectedSuit);
  const [mathModalOpen, setMathModalOpen] = useState<boolean>(false);

  const [isWideDesktop, setIsWideDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? (window.matchMedia?.('(min-width: 920px)').matches ?? false)
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 920px)');
    const onChange = () => setIsWideDesktop(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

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
        selectedSuit: persistedSuitRef.current,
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

  const handleCardDrop = useCallback(
    (target: AssignmentTarget, cardIndex: CardIndex, _source: DragSource) => {
      if (target.kind === 'myHand') {
        updateHandWithHistory((prev) => {
          if (prev.myHand[target.slotIndex] === cardIndex) return prev;
          return assignCardToMyHand(prev, target.slotIndex, cardIndex);
        });
        setManualTarget(null);
        return;
      }

      updateHandWithHistory((prev) => {
        if (prev.tricks[target.trickIndex]?.[target.player] === cardIndex) {
          return prev;
        }
        return assignCardToTrick(prev, target.trickIndex, target.player, cardIndex);
      });
      setManualTarget(null);
    },
    [updateHandWithHistory]
  );

  const { draggingState, hoveredDropTarget, startDrag } = useCardDragDrop({
    onDrop: handleCardDrop,
  });

  const handleStartHandDrag = useCallback(
    (
      cardIndex: CardIndex,
      faceDown: boolean,
      e: React.PointerEvent,
      onTap: () => void
    ) => {
      startDrag(cardIndex, 'myHand', faceDown, e, onTap);
    },
    [startDrag]
  );

  const handleStartDeckDrag = useCallback(
    (cardIndex: CardIndex, e: React.PointerEvent, onTap: () => void) => {
      startDrag(cardIndex, 'deck', false, e, onTap);
    },
    [startDrag]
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

  const isFoldSplit = effectiveMode === 'flex' || effectiveMode === 'book';

  const hasActiveCall =
    handState.truco.level !== 'none' || handState.envido.level !== 'none';
  const shouldAutoOpenCalls = (isWideDesktop && !isFoldSplit) || hasActiveCall;
  const [callsAutoOpen, setCallsAutoOpen] = useState<boolean>(
    () => shouldAutoOpenCalls
  );

  useEffect(() => {
    if (shouldAutoOpenCalls) {
      setCallsAutoOpen(true);
    }
  }, [shouldAutoOpenCalls]);

  const handleNewHand = useCallback(() => {
    setHandState((prev) => {
      const nextMano: Player = prev.mano === 'me' ? 'opponent' : 'me';
      const fresh = createInitialHandState(nextMano);
      fresh.opponentProfile = prev.opponentProfile;
      return fresh;
    });
    setHandHistory([]);
    setManualTarget(null);
    setCallsAutoOpen(isWideDesktop && !isFoldSplit);
    clearPeekImmediate();
  }, [clearPeekImmediate, isWideDesktop, isFoldSplit]);

  const handleResetHand = useCallback(() => {
    setHandState((prev) => {
      const fresh = createInitialHandState(prev.mano);
      fresh.opponentProfile = prev.opponentProfile;
      return fresh;
    });
    setHandHistory([]);
    setManualTarget(null);
    setCallsAutoOpen(isWideDesktop && !isFoldSplit);
    clearPeekImmediate();
  }, [clearPeekImmediate, isWideDesktop, isFoldSplit]);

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

  const trucoDialogue = useMemo(
    () => describeTrucoDialogue(handState.truco),
    [handState.truco]
  );
  const envidoDialogue = useMemo(
    () => describeEnvidoDialogue(handState.envido, scoreboard),
    [handState.envido, scoreboard]
  );

  const { callsMeta, callsTone } = useMemo(() => {
    const trucoActive = handState.truco.level !== 'none';
    const envidoActive = handState.envido.level !== 'none';

    if (!trucoActive && !envidoActive) {
      return {
        callsMeta: 'No calls (Truco 1 pt)',
        callsTone: 'default' as const,
      };
    }

    const tone: 'default' | 'win' | 'loss' | 'gold' =
      trucoDialogue.statusTone === 'pending' ||
      envidoDialogue.statusTone === 'pending'
        ? 'gold'
        : trucoDialogue.statusTone === 'accepted' ||
            envidoDialogue.statusTone === 'accepted'
          ? 'win'
          : 'loss';

    if (trucoActive && !envidoActive) {
      return { callsMeta: trucoDialogue.headline, callsTone: tone };
    }
    if (envidoActive && !trucoActive) {
      return { callsMeta: envidoDialogue.headline, callsTone: tone };
    }

    const meta =
      envidoDialogue.statusTone === 'pending' &&
      trucoDialogue.statusTone !== 'pending'
        ? `${envidoDialogue.headline} · ${trucoDialogue.headline}`
        : `${trucoDialogue.headline} · ${envidoDialogue.headline}`;
    return { callsMeta: meta, callsTone: tone };
  }, [
    handState.truco.level,
    handState.envido.level,
    trucoDialogue,
    envidoDialogue,
  ]);

  const topThreat = report.topThreats[0];
  const threatsMeta = topThreat
    ? `Top ${getCard(topThreat.cardIndex).shortLabel} ${Math.round(topThreat.probability * 100)}%`
    : `Raw ${Math.round(report.trucoRawWinProb * 100)}%`;

  const renderHeaderBar = () => (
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
  );

  const renderBigProbHero = () => (
    <BigProbHero
      report={report}
      handState={handState}
      stealthHud={stealthHud}
      onToggleStealthHud={() => setStealthHud((v) => !v)}
      onToggleProfile={handleToggleProfile}
      onAwardTrucoAndNext={handleAwardTrucoAndNext}
    />
  );

  const renderCallsDrawer = () => (
    <div className="calls-drawer-slot">
      <DrawerSection
        title="Calls"
        meta={callsMeta}
        metaTone={callsTone}
        defaultOpen={callsAutoOpen}
      >
        <CallsDialogue
          handState={handState}
          scoreboard={scoreboard}
          onChangeEnvido={handleChangeEnvido}
          onChangeTruco={handleChangeTruco}
          embedded
        />
      </DrawerSection>
    </div>
  );

  const renderMyHandDropZone = () => (
    <MyHandDropZone
      handState={handState}
      report={report}
      activeTarget={activeTarget}
      hoveredDropTarget={hoveredDropTarget}
      onSelectTarget={setManualTarget}
      onClearMyHandSlot={handleClearMyHandSlot}
      onQuickPlayFromHand={handleQuickPlayFromHand}
      onStartCardDrag={handleStartHandDrag}
      hideCards={hideCards}
      isPeeking={isPeeking}
      onPeekStart={handlePeekStart}
      onPeekEnd={handlePeekEnd}
      onTimedPeek={handleTimedPeek}
    />
  );

  const renderFullDeckGrid = () => (
    <FullDeckGrid
      handState={handState}
      activeTarget={activeTarget}
      manualTarget={manualTarget}
      onSetManualTarget={setManualTarget}
      onAssignCard={handleAssignCard}
      onRemoveCard={handleRemoveCard}
      onStartCardDrag={handleStartDeckDrag}
      onUndoHand={handleUndoHand}
      canUndoHand={handHistory.length > 0}
      hideCards={hideCards}
      isPeeking={isPeeking}
    />
  );

  const renderThreatsDrawer = () => (
    <DrawerSection
      title="Threats & Odds Breakdown"
      meta={threatsMeta}
      defaultOpen={false}
    >
      <ThreatPanel report={report} embedded />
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
          {renderHeaderBar()}

          {renderBigProbHero()}

          <div className="stage-board-grid">
            <TrucoScoreboard
              scoreboard={scoreboard}
              handState={handState}
              onAddPoints={handleAddPoints}
              onSetTarget={handleSetTarget}
              onRename={handleRename}
              onUndo={handleUndoScore}
              onResetScore={handleResetScore}
            />

            <div className="stage-table-col">
              <TableBoard
                handState={handState}
                activeTarget={activeTarget}
                hoveredDropTarget={hoveredDropTarget}
                onSelectTarget={setManualTarget}
                onClearTrickSlot={handleClearTrickSlot}
              />
              {renderCallsDrawer()}
            </div>
          </div>

          {renderMyHandDropZone()}

          {renderFullDeckGrid()}

          {renderThreatsDrawer()}
        </main>
      ) : (
        <>
          {/* PUBLIC PANE: Strictly public scoreboard + face-up table tricks */}
          <section
            className="fold-public-pane"
            data-flipped={
              effectiveMode === 'flex' && flipPublicPane ? 'true' : 'false'
            }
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

              <TableBoard
                handState={handState}
                activeTarget={null}
                hoveredDropTarget={null}
                onSelectTarget={NOOP_SELECT_TARGET}
                onClearTrickSlot={NOOP_CLEAR_TRICK}
                readOnlyPublic
                compact
              />
            </div>
          </section>

          {/* PHYSICAL HINGE BUFFER */}
          <div className="fold-hinge" aria-hidden="true">
            <span>{effectiveMode === 'flex' ? 'Fold Hinge' : 'Hinge'}</span>
          </div>

          {/* PRIVATE PANE: Header -> BigProbHero -> Table + Calls -> My Hand -> Deck -> Threats */}
          <main className="fold-private-pane" aria-label="Private Controls Pane">
            <div className="fold-private-inner">
              {renderHeaderBar()}

              {renderBigProbHero()}

              <TableBoard
                handState={handState}
                activeTarget={activeTarget}
                hoveredDropTarget={hoveredDropTarget}
                onSelectTarget={setManualTarget}
                onClearTrickSlot={handleClearTrickSlot}
              />

              {renderCallsDrawer()}

              {renderMyHandDropZone()}

              {renderFullDeckGrid()}

              {renderThreatsDrawer()}
            </div>
          </main>
        </>
      )}

      {!coverMode && <DragGhostCard draggingState={draggingState} />}
      <MathModal open={mathModalOpen} onClose={() => setMathModalOpen(false)} />
    </div>
  );
}

export default App;
