import { CARD_ENVIDO_VAL, CARD_SUIT_INDEX } from './deck';
import type { CardIndex, Player } from './types';

/**
 * Computes exact Argentine Truco Envido points for three card indices (0..39).
 * Uses zero-allocation lookups via typed arrays so inner combinatorics stay fast.
 */
export function computeEnvidoFromIndices(c0: number, c1: number, c2: number): number {
  const s0 = CARD_SUIT_INDEX[c0]!;
  const s1 = CARD_SUIT_INDEX[c1]!;
  const s2 = CARD_SUIT_INDEX[c2]!;

  const v0 = CARD_ENVIDO_VAL[c0]!;
  const v1 = CARD_ENVIDO_VAL[c1]!;
  const v2 = CARD_ENVIDO_VAL[c2]!;

  let best = -1;
  if (s0 === s1) {
    const score = 20 + v0 + v1;
    if (score > best) best = score;
  }
  if (s0 === s2) {
    const score = 20 + v0 + v2;
    if (score > best) best = score;
  }
  if (s1 === s2) {
    const score = 20 + v1 + v2;
    if (score > best) best = score;
  }

  if (best >= 0) {
    return best;
  }

  let maxSingle = v0;
  if (v1 > maxSingle) maxSingle = v1;
  if (v2 > maxSingle) maxSingle = v2;
  return maxSingle;
}

/**
 * Computes exact Envido when all 3 cards are known, or the current guaranteed Envido
 * if at least 2 known cards share a suit (if 2 cards differ in suit, returns null
 * because the 3rd card could still complete a pair).
 */
export function computePartialEnvido(cards: readonly CardIndex[]): number | null {
  if (cards.length === 3) {
    return computeEnvidoFromIndices(cards[0]!, cards[1]!, cards[2]!);
  }
  if (cards.length === 2) {
    const c0 = cards[0]!;
    const c1 = cards[1]!;
    if (CARD_SUIT_INDEX[c0] === CARD_SUIT_INDEX[c1]) {
      return 20 + CARD_ENVIDO_VAL[c0]! + CARD_ENVIDO_VAL[c1]!;
    }
  }
  return null;
}

/**
 * Checks whether 'me' wins an Envido showdown against 'opponent'.
 * In Argentine Truco, ties always go to the Mano player.
 */
export function doesMeWinEnvido(myScore: number, oppScore: number, mano: Player): boolean {
  if (myScore > oppScore) return true;
  if (oppScore > myScore) return false;
  return mano === 'me';
}

/**
 * Validates whether an integer is a legal Argentine Truco Envido total.
 * Legal values are 0..7 (no matching suit) and 20..33 (two matching-suit cards).
 * Values 8..19 are impossible.
 */
export function isValidEnvidoScore(score: number): boolean {
  if (!Number.isInteger(score)) return false;
  return (score >= 0 && score <= 7) || (score >= 20 && score <= 33);
}
