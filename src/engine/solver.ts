import { CARD_NORMALIZED_STRENGTH, CARD_TRUCO_RANK } from './deck';
import type { HandState, TrickWinner } from './types';

function winnerToCode(w: TrickWinner | null): number {
  if (w === 'me') return 1;
  if (w === 'opponent') return 0;
  if (w === 'parda') return 2;
  return -1;
}

/**
 * Exact zero-allocation minimax solver for a 1v1 Truco subgame with perfect knowledge
 * of both 3-card hands at the leaf world.
 *
 * Returns 1 if 'me' wins the hand under optimal minimax play, or 0 if 'opponent' wins.
 */
export function solveTrucoSubgame(
  m0: number,
  m1: number,
  m2: number,
  o0: number,
  o1: number,
  o2: number,
  trickIndex: 0 | 1 | 2,
  curMy: number,
  curOpp: number,
  w0: number, // -1=null, 0=opp, 1=me, 2=parda
  w1: number,
  manoIsMe: boolean
): number {
  // If both cards for the current trick are placed, resolve the trick immediately.
  if (curMy >= 0 && curOpp >= 0) {
    const rMy = CARD_TRUCO_RANK[curMy]!;
    const rOpp = CARD_TRUCO_RANK[curOpp]!;
    const w = rMy > rOpp ? 1 : rOpp > rMy ? 0 : 2;

    if (trickIndex === 0) {
      return solveTrucoSubgame(m0, m1, m2, o0, o1, o2, 1, -1, -1, w, -1, manoIsMe);
    }

    if (trickIndex === 1) {
      if (w0 === 1 && (w === 1 || w === 2)) return 1;
      if (w0 === 0 && (w === 0 || w === 2)) return 0;
      if (w0 === 2 && w === 1) return 1;
      if (w0 === 2 && w === 0) return 0;
      return solveTrucoSubgame(m0, m1, m2, o0, o1, o2, 2, -1, -1, w0, w, manoIsMe);
    }

    // trickIndex === 2
    if (w === 1) return 1;
    if (w === 0) return 0;
    if (w0 === 1) return 1;
    if (w0 === 0) return 0;
    return manoIsMe ? 1 : 0;
  }

  // Determine whose turn it is on the current trick.
  let isMeTurn: boolean;
  if (curMy >= 0) {
    isMeTurn = false;
  } else if (curOpp >= 0) {
    isMeTurn = true;
  } else if (trickIndex === 0) {
    isMeTurn = manoIsMe;
  } else if (trickIndex === 1) {
    isMeTurn = w0 === 2 ? manoIsMe : w0 === 1;
  } else {
    isMeTurn = w1 === 2 ? manoIsMe : w1 === 1;
  }

  if (isMeTurn) {
    if (
      m0 >= 0 &&
      solveTrucoSubgame(-1, m1, m2, o0, o1, o2, trickIndex, m0, curOpp, w0, w1, manoIsMe) === 1
    ) {
      return 1;
    }
    if (
      m1 >= 0 &&
      solveTrucoSubgame(m0, -1, m2, o0, o1, o2, trickIndex, m1, curOpp, w0, w1, manoIsMe) === 1
    ) {
      return 1;
    }
    if (
      m2 >= 0 &&
      solveTrucoSubgame(m0, m1, -1, o0, o1, o2, trickIndex, m2, curOpp, w0, w1, manoIsMe) === 1
    ) {
      return 1;
    }
    return 0;
  }

  // Opponent's turn (minimizer)
  if (
    o0 >= 0 &&
    solveTrucoSubgame(m0, m1, m2, -1, o1, o2, trickIndex, curMy, o0, w0, w1, manoIsMe) === 0
  ) {
    return 0;
  }
  if (
    o1 >= 0 &&
    solveTrucoSubgame(m0, m1, m2, o0, -1, o2, trickIndex, curMy, o1, w0, w1, manoIsMe) === 0
  ) {
    return 0;
  }
  if (
    o2 >= 0 &&
    solveTrucoSubgame(m0, m1, m2, o0, o1, -1, trickIndex, curMy, o2, w0, w1, manoIsMe) === 0
  ) {
    return 0;
  }
  return 1;
}

export function encodeTrickWinner(w: TrickWinner | null): number {
  return winnerToCode(w);
}

/**
 * Computes the opponent's perceived hand strength s(H) in [0, 1] strictly from
 * information visible to the opponent (their remaining unplayed cards, cards
 * already on the table, trick lead state, and whether they can beat a face-up
 * card of ours). Never peeks at our hidden unplayed cards.
 */
export function computeOpponentContextualStrength(
  oppCard0: number,
  oppCard1: number,
  oppCard2: number,
  oppPlayedCards: readonly number[],
  trickWinners: readonly (TrickWinner | null)[],
  state: HandState
): number {
  const p0 = oppPlayedCards[0] ?? -1;
  const p1 = oppPlayedCards[1] ?? -1;
  const p2 = oppPlayedCards[2] ?? -1;

  // Identify remaining unplayed cards for the opponent without allocating arrays or maps.
  let r0 = -1;
  let r1 = -1;
  let r2 = -1;
  let remCount = 0;

  if (oppCard0 !== p0 && oppCard0 !== p1 && oppCard0 !== p2) {
    r0 = oppCard0;
    remCount++;
  }
  if (oppCard1 !== p0 && oppCard1 !== p1 && oppCard1 !== p2) {
    if (remCount === 0) r0 = oppCard1;
    else r1 = oppCard1;
    remCount++;
  }
  if (oppCard2 !== p0 && oppCard2 !== p1 && oppCard2 !== p2) {
    if (remCount === 0) r0 = oppCard2;
    else if (remCount === 1) r1 = oppCard2;
    else r2 = oppCard2;
    remCount++;
  }

  let strength = 0.5;
  if (remCount === 3) {
    let hi = CARD_NORMALIZED_STRENGTH[r0]!;
    let mid = CARD_NORMALIZED_STRENGTH[r1]!;
    let lo = CARD_NORMALIZED_STRENGTH[r2]!;
    if (mid > hi) {
      const tmp = hi;
      hi = mid;
      mid = tmp;
    }
    if (lo > mid) {
      const tmp = mid;
      mid = lo;
      lo = tmp;
    }
    if (mid > hi) {
      const tmp = hi;
      hi = mid;
      mid = tmp;
    }
    strength = 0.48 * hi + 0.36 * mid + 0.16 * lo;
  } else if (remCount === 2) {
    const a = CARD_NORMALIZED_STRENGTH[r0]!;
    const b = CARD_NORMALIZED_STRENGTH[r1]!;
    const hi = a >= b ? a : b;
    const lo = a >= b ? b : a;
    strength = 0.62 * hi + 0.38 * lo;
  } else if (remCount === 1) {
    strength = CARD_NORMALIZED_STRENGTH[r0]!;
  }

  // Adjust for trick outcomes already realized on the table.
  const w0 = trickWinners[0];
  if (w0 === 'opponent') {
    strength += 0.2;
  } else if (w0 === 'me') {
    strength -= 0.18;
  } else if (w0 === 'parda') {
    strength += state.mano === 'opponent' ? 0.08 : -0.05;
  }

  // Check if 'me' has a face-up card on an unresolved trick that the opponent can see.
  for (let t = 0; t < 3; t++) {
    const slot = state.tricks[t]!;
    if (slot.me !== null && slot.opponent === null) {
      const myRank = CARD_TRUCO_RANK[slot.me]!;
      let canBeat = false;
      let canTie = false;

      if (r0 >= 0) {
        const rank = CARD_TRUCO_RANK[r0]!;
        if (rank > myRank) canBeat = true;
        else if (rank === myRank) canTie = true;
      }
      if (!canBeat && r1 >= 0) {
        const rank = CARD_TRUCO_RANK[r1]!;
        if (rank > myRank) canBeat = true;
        else if (rank === myRank) canTie = true;
      }
      if (!canBeat && r2 >= 0) {
        const rank = CARD_TRUCO_RANK[r2]!;
        if (rank > myRank) canBeat = true;
        else if (rank === myRank) canTie = true;
      }

      if (canBeat) {
        strength += 0.15;
      } else if (canTie && (w0 === 'opponent' || (w0 === 'parda' && state.mano === 'opponent'))) {
        strength += 0.12;
      } else if (!canTie) {
        strength -= 0.24;
      }
      break;
    }
  }

  if (strength < 0) return 0;
  if (strength > 1) return 1;
  return strength;
}
