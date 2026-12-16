import { getNextTurn } from './rules';
import type {
  AssignmentTarget,
  CardIndex,
  HandState,
  Player,
} from './types';

export function createInitialHandState(mano: Player = 'me'): HandState {
  return {
    mano,
    myHand: [null, null, null],
    tricks: [
      { me: null, opponent: null },
      { me: null, opponent: null },
      { me: null, opponent: null },
    ],
    envido: {
      level: 'none',
      caller: null,
      status: 'none',
      opponentDeclaredPoints: null,
      opponentSonBuenas: false,
    },
    truco: {
      level: 'none',
      caller: null,
      status: 'none',
    },
    opponentProfile: 'honest',
  };
}

function cloneState(state: HandState): HandState {
  return {
    ...state,
    myHand: [...state.myHand] as [CardIndex | null, CardIndex | null, CardIndex | null],
    tricks: [
      { ...state.tricks[0] },
      { ...state.tricks[1] },
      { ...state.tricks[2] },
    ],
    envido: { ...state.envido },
    truco: { ...state.truco },
  };
}

/**
 * Removes cardIndex from any trick slot (and from myHand if removeFromMyHand is true).
 */
function scrubCardDuplicates(
  next: HandState,
  cardIndex: CardIndex,
  keepLocation?:
    | { kind: 'myHand'; slotIndex: 0 | 1 | 2 }
    | { kind: 'trick'; trickIndex: 0 | 1 | 2; player: Player }
): void {
  const keepMyHand =
    keepLocation?.kind === 'myHand' ||
    (keepLocation?.kind === 'trick' && keepLocation.player === 'me');

  if (!keepMyHand) {
    for (let i = 0; i < 3; i++) {
      if (next.myHand[i] === cardIndex) {
        next.myHand[i] = null;
      }
    }
  } else if (keepLocation?.kind === 'myHand') {
    for (let i = 0; i < 3; i++) {
      if (i !== keepLocation.slotIndex && next.myHand[i] === cardIndex) {
        next.myHand[i] = null;
      }
    }
  }

  for (let t = 0; t < 3; t++) {
    const slot = next.tricks[t]!;
    const isKeepMe =
      keepLocation?.kind === 'trick' &&
      keepLocation.trickIndex === t &&
      keepLocation.player === 'me';
    const isKeepOpp =
      keepLocation?.kind === 'trick' &&
      keepLocation.trickIndex === t &&
      keepLocation.player === 'opponent';

    // If card is explicitly placed in myHand slot, keep any existing trick reference ONLY if it was already 'me'?
    // No: when reassigning a card to a different myHand slot, clear opponent occurrences and duplicate 'me' occurrences only if moved from opponent.
    if (!isKeepMe && slot.me === cardIndex && keepLocation?.kind !== 'myHand') {
      slot.me = null;
    }
    if (!isKeepOpp && slot.opponent === cardIndex) {
      slot.opponent = null;
    }
  }
}

export function assignCardToMyHand(
  state: HandState,
  slotIndex: 0 | 1 | 2,
  cardIndex: CardIndex
): HandState {
  const next = cloneState(state);
  const previousCardInSlot = next.myHand[slotIndex];
  if (previousCardInSlot !== null && previousCardInSlot !== cardIndex) {
    // If the replaced card was on the table as 'me', clear its table slot too to maintain consistency.
    for (let t = 0; t < 3; t++) {
      if (next.tricks[t]!.me === previousCardInSlot) {
        next.tricks[t]!.me = null;
      }
    }
  }

  scrubCardDuplicates(next, cardIndex, { kind: 'myHand', slotIndex });
  next.myHand[slotIndex] = cardIndex;
  return next;
}

export function assignCardToTrick(
  state: HandState,
  trickIndex: 0 | 1 | 2,
  player: Player,
  cardIndex: CardIndex
): HandState {
  const next = cloneState(state);
  scrubCardDuplicates(next, cardIndex, { kind: 'trick', trickIndex, player });
  next.tricks[trickIndex]![player] = cardIndex;

  if (player === 'me') {
    // Ensure cardIndex is represented in myHand without evicting already-played cards.
    const alreadyInHand = next.myHand.includes(cardIndex);
    if (!alreadyInHand) {
      const playedByMe = new Set<CardIndex>();
      for (let t = 0; t < 3; t++) {
        const played = next.tricks[t]!.me;
        if (played !== null && t !== trickIndex) {
          playedByMe.add(played);
        }
      }
      const emptyIdx = next.myHand.findIndex((c) => c === null);
      if (emptyIdx >= 0) {
        next.myHand[emptyIdx] = cardIndex;
      } else {
        const replaceableIdx = next.myHand.findIndex(
          (c) => c !== null && !playedByMe.has(c)
        );
        if (replaceableIdx >= 0) {
          next.myHand[replaceableIdx] = cardIndex;
        }
      }
    }
  }

  return next;
}

export function removeCardEverywhere(state: HandState, cardIndex: CardIndex): HandState {
  const next = cloneState(state);
  for (let i = 0; i < 3; i++) {
    if (next.myHand[i] === cardIndex) {
      next.myHand[i] = null;
    }
    if (next.tricks[i]!.me === cardIndex) {
      next.tricks[i]!.me = null;
    }
    if (next.tricks[i]!.opponent === cardIndex) {
      next.tricks[i]!.opponent = null;
    }
  }
  return next;
}

export function clearMyHandSlot(state: HandState, slotIndex: 0 | 1 | 2): HandState {
  const next = cloneState(state);
  const removed = next.myHand[slotIndex];
  next.myHand[slotIndex] = null;
  if (removed !== null) {
    for (let t = 0; t < 3; t++) {
      if (next.tricks[t]!.me === removed) {
        next.tricks[t]!.me = null;
      }
    }
  }
  return next;
}

export function clearTrickSlot(
  state: HandState,
  trickIndex: 0 | 1 | 2,
  player: Player
): HandState {
  const next = cloneState(state);
  next.tricks[trickIndex]![player] = null;
  return next;
}

/**
 * Determines where a deck click should automatically go when Auto-target is active:
 * 1. Fill any empty slot in My Hand while no cards have been played on the table yet.
 * 2. Otherwise follow exact turn order on the table (Primera -> Segunda -> Tercera).
 */
export function getNextAutoTarget(state: HandState): AssignmentTarget | null {
  const anyTableCardPlayed = state.tricks.some(
    (slot) => slot.me !== null || slot.opponent !== null
  );

  if (!anyTableCardPlayed) {
    const emptySlot = state.myHand.findIndex((c) => c === null);
    if (emptySlot >= 0) {
      return { kind: 'myHand', slotIndex: emptySlot as 0 | 1 | 2 };
    }
  }

  const nextTurn = getNextTurn(state);
  if (nextTurn) {
    return {
      kind: 'trick',
      trickIndex: nextTurn.trickIndex,
      player: nextTurn.player,
    };
  }

  const fallbackEmpty = state.myHand.findIndex((c) => c === null);
  if (fallbackEmpty >= 0) {
    return { kind: 'myHand', slotIndex: fallbackEmpty as 0 | 1 | 2 };
  }

  return null;
}

export function getCardLocationMap(
  state: HandState
): Map<CardIndex, 'myHand' | 'myTable' | 'oppTable'> {
  const map = new Map<CardIndex, 'myHand' | 'myTable' | 'oppTable'>();
  for (const c of state.myHand) {
    if (c !== null) map.set(c, 'myHand');
  }
  for (const slot of state.tricks) {
    if (slot.me !== null) map.set(slot.me, 'myTable');
    if (slot.opponent !== null) map.set(slot.opponent, 'oppTable');
  }
  return map;
}
