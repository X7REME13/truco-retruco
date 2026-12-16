import { compareTrucoCards } from './deck';
import type {
  AssignmentTarget,
  CallStatus,
  EnvidoLevel,
  HandState,
  Player,
  TrickWinner,
  TrucoLevel,
} from './types';

export function getTrickWinners(state: HandState): [TrickWinner | null, TrickWinner | null, TrickWinner | null] {
  const results: [TrickWinner | null, TrickWinner | null, TrickWinner | null] = [null, null, null];
  for (let i = 0; i < 3; i++) {
    const slot = state.tricks[i]!;
    if (slot.me !== null && slot.opponent !== null) {
      results[i] = compareTrucoCards(slot.me, slot.opponent);
    }
  }
  return results;
}

/**
 * Resolves the overall Truco hand winner from completed trick results, enforcing
 * all Argentine Truco Parda tie-break rules:
 * - Parda 1st -> 2nd trick winner wins (unless 2nd is also Parda -> 3rd decides, else Mano).
 * - Win 1st + Parda 2nd -> 1st trick winner wins.
 * - Split 1st/2nd + Parda 3rd -> 1st trick winner wins.
 * - Triple Parda -> Mano wins.
 */
export function resolveHandWinner(
  trickResults: readonly (TrickWinner | null)[],
  mano: Player
): Player | null {
  const w0 = trickResults[0] ?? null;
  const w1 = trickResults[1] ?? null;
  const w2 = trickResults[2] ?? null;

  if (w0 === null || w1 === null) {
    return null;
  }

  // Resolution after Trick 2 (Segunda)
  if (w0 === 'me' && (w1 === 'me' || w1 === 'parda')) return 'me';
  if (w0 === 'opponent' && (w1 === 'opponent' || w1 === 'parda')) return 'opponent';
  if (w0 === 'parda' && w1 === 'me') return 'me';
  if (w0 === 'parda' && w1 === 'opponent') return 'opponent';

  // Requires Trick 3 (Tercera)
  if (w2 === null) {
    return null;
  }

  if (w2 === 'me') return 'me';
  if (w2 === 'opponent') return 'opponent';

  // Trick 3 is Parda: Primera winner wins, or Mano if triple Parda.
  if (w0 === 'me') return 'me';
  if (w0 === 'opponent') return 'opponent';
  return mano;
}

export function getResolvedWinnerWithCalls(state: HandState): Player | null {
  if (state.truco.status === 'rejected' && state.truco.caller !== null) {
    return state.truco.caller;
  }
  return resolveHandWinner(getTrickWinners(state), state.mano);
}

/**
 * Returns the leader of a given trick index assuming prior tricks have completed.
 */
export function getTrickLeader(
  trickIndex: 0 | 1 | 2,
  trickResults: readonly (TrickWinner | null)[],
  mano: Player
): Player {
  if (trickIndex === 0) return mano;
  if (trickIndex === 1) {
    const w0 = trickResults[0];
    return w0 === 'parda' || w0 === null || w0 === undefined ? mano : w0;
  }
  const w1 = trickResults[1];
  return w1 === 'parda' || w1 === null || w1 === undefined ? mano : w1;
}

/**
 * Returns whose turn it is to play the next card onto the table, or null if the
 * hand is already decided or all three tricks are complete.
 */
export function getNextTurn(
  state: HandState
): { trickIndex: 0 | 1 | 2; player: Player } | null {
  if (state.truco.status === 'rejected' && state.truco.caller !== null) {
    return null;
  }

  const results = getTrickWinners(state);
  if (resolveHandWinner(results, state.mano) !== null) {
    return null;
  }

  for (let t = 0; t < 3; t++) {
    const trickIdx = t as 0 | 1 | 2;
    const leader = getTrickLeader(trickIdx, results, state.mano);
    const follower: Player = leader === 'me' ? 'opponent' : 'me';
    const slot = state.tricks[trickIdx]!;

    if (slot[leader] === null) {
      return { trickIndex: trickIdx, player: leader };
    }
    if (slot[follower] === null) {
      return { trickIndex: trickIdx, player: follower };
    }
  }

  return null;
}

/**
 * Returns true if Envido is still eligible to be called or settled.
 * In Argentine Truco, Envido must be called before the 2nd trick begins
 * (i.e. while fewer than 2 players have completed Primera and moved to Segunda).
 */
export function isEnvidoWindowOpen(state: HandState): boolean {
  if (state.envido.status === 'accepted' || state.envido.status === 'rejected') {
    return true; // Still relevant to show/evaluate if already called this hand
  }
  const trick1 = state.tricks[1]!;
  return trick1.me === null && trick1.opponent === null;
}

export function getTrucoStakes(
  level: TrucoLevel,
  status: CallStatus
): { acceptedPoints: number; rejectedPoints: number; activePoints: number } {
  const table: Record<TrucoLevel, { accepted: number; rejected: number }> = {
    none: { accepted: 1, rejected: 1 },
    truco: { accepted: 2, rejected: 1 },
    retruco: { accepted: 3, rejected: 2 },
    vale_cuatro: { accepted: 4, rejected: 3 },
  };
  const { accepted, rejected } = table[level];
  const activePoints =
    level === 'none'
      ? 1
      : status === 'rejected'
        ? rejected
        : accepted;

  return {
    acceptedPoints: accepted,
    rejectedPoints: rejected,
    activePoints,
  };
}

export function getEnvidoStakes(
  level: EnvidoLevel,
  myScore: number,
  oppScore: number,
  target: 15 | 30
): { acceptedPoints: number; rejectedPoints: number } {
  switch (level) {
    case 'none':
      return { acceptedPoints: 0, rejectedPoints: 0 };
    case 'envido':
      return { acceptedPoints: 2, rejectedPoints: 1 };
    case 'envido_envido':
      return { acceptedPoints: 4, rejectedPoints: 2 };
    case 'real_envido':
      return { acceptedPoints: 3, rejectedPoints: 1 };
    case 'falta_envido': {
      // Standard Argentine Truco rule: points needed by the leader to reach target (or 15 in Malas if playing 30-pt match in some variants, here exact points to target).
      const leaderScore = Math.max(myScore, oppScore);
      const faltaPoints = Math.max(1, target - leaderScore);
      return { acceptedPoints: faltaPoints, rejectedPoints: 1 };
    }
  }
}

/**
 * Exact score-differential pot-odds break-even win probability for calling Quiero
 * instead of No Quiero:
 * - Quiero expected net differential: +A*p - A*(1-p) = 2*A*p - A
 * - No Quiero net differential: -R
 * Setting 2*A*p - A = -R yields p* = (A - R) / (2 * A).
 */
export function getCallBreakEven(acceptedPoints: number, rejectedPoints: number): number {
  if (acceptedPoints <= 0) return 0.5;
  const breakEven = (acceptedPoints - rejectedPoints) / (2 * acceptedPoints);
  return Math.max(0, Math.min(1, breakEven));
}

export function formatAssignmentTarget(target: AssignmentTarget | null): string {
  if (!target) return 'Hand complete (click any slot to edit)';
  if (target.kind === 'myHand') {
    return `My Hand — Card #${target.slotIndex + 1}`;
  }
  const trickName =
    target.trickIndex === 0
      ? 'Primera (Trick 1)'
      : target.trickIndex === 1
        ? 'Segunda (Trick 2)'
        : 'Tercera (Trick 3)';
  const who = target.player === 'me' ? 'Yo' : 'Rival';
  return `${trickName} — ${who}`;
}
