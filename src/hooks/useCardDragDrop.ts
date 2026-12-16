import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AssignmentTarget, CardIndex } from '../engine/types';

export type DragSource = 'deck' | 'myHand';

export interface DraggingState {
  cardIndex: CardIndex;
  source: DragSource;
  faceDown: boolean;
  x: number;
  y: number;
}

export interface UseCardDragDropOptions {
  onDrop: (
    target: AssignmentTarget,
    cardIndex: CardIndex,
    source: DragSource
  ) => void;
}

interface ActiveDragSession {
  pointerId: number;
  cardIndex: CardIndex;
  source: DragSource;
  faceDown: boolean;
  startX: number;
  startY: number;
  isDragging: boolean;
  onTap?: () => void;
}

const DRAG_THRESHOLD_PX = 6;

function parseDropZoneElement(zoneEl: Element): AssignmentTarget | null {
  const zoneKind = zoneEl.getAttribute('data-drop-zone');

  if (zoneKind === 'myHand') {
    const rawSlot = zoneEl.getAttribute('data-slot-index');
    if (rawSlot === '0' || rawSlot === '1' || rawSlot === '2') {
      return {
        kind: 'myHand',
        slotIndex: Number(rawSlot) as 0 | 1 | 2,
      };
    }
    return null;
  }

  if (zoneKind === 'trick') {
    const rawTrick = zoneEl.getAttribute('data-trick-index');
    const rawPlayer = zoneEl.getAttribute('data-player');
    if (
      (rawTrick === '0' || rawTrick === '1' || rawTrick === '2') &&
      (rawPlayer === 'me' || rawPlayer === 'opponent')
    ) {
      return {
        kind: 'trick',
        trickIndex: Number(rawTrick) as 0 | 1 | 2,
        player: rawPlayer,
      };
    }
    return null;
  }

  return null;
}

function detectDropTargetAtPoint(
  clientX: number,
  clientY: number
): AssignmentTarget | null {
  if (
    typeof document === 'undefined' ||
    typeof document.elementsFromPoint !== 'function'
  ) {
    return null;
  }

  const stack = document.elementsFromPoint(clientX, clientY);
  for (const el of stack) {
    const zoneEl = el.closest('[data-drop-zone]');
    if (!zoneEl) continue;
    const parsed = parseDropZoneElement(zoneEl);
    if (parsed !== null) {
      return parsed;
    }
  }
  return null;
}

function isSameTarget(
  a: AssignmentTarget | null,
  b: AssignmentTarget | null
): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (a.kind !== b.kind) return false;
  if (a.kind === 'myHand' && b.kind === 'myHand') {
    return a.slotIndex === b.slotIndex;
  }
  if (a.kind === 'trick' && b.kind === 'trick') {
    return a.trickIndex === b.trickIndex && a.player === b.player;
  }
  return false;
}

/**
 * Custom Pointer Events drag-and-drop hook for touch and desktop pointers.
 * Uses window-level listeners and `document.elementsFromPoint` hit-testing
 * so touch sliding never drops on Android/iOS and quick taps remain responsive.
 */
export function useCardDragDrop({ onDrop }: UseCardDragDropOptions) {
  const [draggingState, setDraggingState] = useState<DraggingState | null>(
    null
  );
  const [hoveredDropTarget, setHoveredDropTarget] =
    useState<AssignmentTarget | null>(null);

  const onDropRef = useRef(onDrop);
  onDropRef.current = onDrop;

  const sessionRef = useRef<ActiveDragSession | null>(null);
  const hoveredRef = useRef<AssignmentTarget | null>(null);
  const cleanupListenersRef = useRef<(() => void) | null>(null);

  const resetVisualState = useCallback(() => {
    if (typeof document !== 'undefined') {
      delete document.body.dataset.cardDragging;
    }
    hoveredRef.current = null;
    setHoveredDropTarget(null);
    setDraggingState(null);
  }, []);

  const teardownSession = useCallback(() => {
    cleanupListenersRef.current?.();
    cleanupListenersRef.current = null;
    sessionRef.current = null;
    resetVisualState();
  }, [resetVisualState]);

  useEffect(() => {
    return () => {
      cleanupListenersRef.current?.();
      cleanupListenersRef.current = null;
      sessionRef.current = null;
      if (typeof document !== 'undefined') {
        delete document.body.dataset.cardDragging;
      }
    };
  }, []);

  const startDrag = useCallback(
    (
      cardIndex: CardIndex,
      source: DragSource,
      faceDown: boolean,
      e: React.PointerEvent,
      onTap?: () => void
    ) => {
      // Ignore secondary/tertiary mouse buttons.
      if (e.pointerType === 'mouse' && e.button !== 0) {
        return;
      }
      // Avoid multi-touch interference if a drag session is already active.
      if (sessionRef.current !== null) {
        return;
      }

      const session: ActiveDragSession = {
        pointerId: e.pointerId,
        cardIndex,
        source,
        faceDown,
        startX: e.clientX,
        startY: e.clientY,
        isDragging: false,
        onTap,
      };
      sessionRef.current = session;

      const handlePointerMove = (ev: PointerEvent) => {
        const active = sessionRef.current;
        if (!active || ev.pointerId !== active.pointerId) return;

        const dx = ev.clientX - active.startX;
        const dy = ev.clientY - active.startY;
        if (!active.isDragging) {
          if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) {
            return;
          }
          active.isDragging = true;
          if (typeof document !== 'undefined') {
            document.body.dataset.cardDragging = 'true';
          }
          if (typeof window !== 'undefined') {
            window.getSelection()?.removeAllRanges();
          }
        }

        const nextTarget = detectDropTargetAtPoint(ev.clientX, ev.clientY);
        if (!isSameTarget(hoveredRef.current, nextTarget)) {
          hoveredRef.current = nextTarget;
          setHoveredDropTarget(nextTarget);
        }

        setDraggingState({
          cardIndex: active.cardIndex,
          source: active.source,
          faceDown: active.faceDown,
          x: ev.clientX,
          y: ev.clientY,
        });
      };

      const handlePointerUp = (ev: PointerEvent) => {
        const active = sessionRef.current;
        if (!active || ev.pointerId !== active.pointerId) return;

        const wasDragging = active.isDragging;
        const dropTarget = wasDragging
          ? detectDropTargetAtPoint(ev.clientX, ev.clientY)
          : null;
        const tapHandler = active.onTap;
        const droppedCard = active.cardIndex;
        const droppedSource = active.source;

        teardownSession();

        if (wasDragging) {
          if (dropTarget !== null) {
            onDropRef.current(dropTarget, droppedCard, droppedSource);
          }
        } else {
          tapHandler?.();
        }
      };

      const handlePointerCancel = (ev: PointerEvent) => {
        const active = sessionRef.current;
        if (!active || ev.pointerId !== active.pointerId) return;
        teardownSession();
      };

      const handleWindowBlur = () => {
        if (sessionRef.current !== null) {
          teardownSession();
        }
      };

      window.addEventListener('pointermove', handlePointerMove, {
        passive: true,
      });
      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', handlePointerCancel);
      window.addEventListener('blur', handleWindowBlur);

      cleanupListenersRef.current = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('pointercancel', handlePointerCancel);
        window.removeEventListener('blur', handleWindowBlur);
      };
    },
    [teardownSession]
  );

  return {
    draggingState,
    hoveredDropTarget,
    startDrag,
  };
}
