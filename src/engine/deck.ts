import type { CardDef, CardId, CardIndex, CardNumber, Suit, TrickWinner } from './types';

export const SUITS: readonly Suit[] = ['espada', 'basto', 'oro', 'copa'];

export const CARD_NUMBERS: readonly CardNumber[] = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

export const SUIT_LABELS: Record<Suit, string> = {
  espada: 'Espada',
  basto: 'Basto',
  oro: 'Oro',
  copa: 'Copa',
};

export const SUIT_SHORT: Record<Suit, string> = {
  espada: 'E',
  basto: 'B',
  oro: 'O',
  copa: 'C',
};

function computeTrucoRank(num: CardNumber, suit: Suit): number {
  if (num === 1 && suit === 'espada') return 14;
  if (num === 1 && suit === 'basto') return 13;
  if (num === 7 && suit === 'espada') return 12;
  if (num === 7 && suit === 'oro') return 11;
  if (num === 3) return 10;
  if (num === 2) return 9;
  if (num === 1) return 8; // 1 of Oro / 1 of Copa
  if (num === 12) return 7;
  if (num === 11) return 6;
  if (num === 10) return 5;
  if (num === 7) return 4; // 7 of Basto / 7 of Copa
  if (num === 6) return 3;
  if (num === 5) return 2;
  return 1; // 4 of any suit
}

function computeEnvidoValue(num: CardNumber): number {
  return num >= 10 ? 0 : num;
}

const builtDeck: CardDef[] = [];
const idToIndexMap = new Map<CardId, CardIndex>();

for (const suit of SUITS) {
  for (const num of CARD_NUMBERS) {
    const index = builtDeck.length;
    const id: CardId = `${num}-${suit}`;
    const card: CardDef = {
      index,
      id,
      number: num,
      suit,
      trucoRank: computeTrucoRank(num, suit),
      envidoValue: computeEnvidoValue(num),
      shortLabel: `${num}${SUIT_SHORT[suit]}`,
      fullName: `${num} de ${SUIT_LABELS[suit]}`,
    };
    builtDeck.push(card);
    idToIndexMap.set(id, index);
  }
}

export const DECK: readonly CardDef[] = builtDeck;

// Dense typed lookup tables indexed by CardIndex (0..39) for zero-allocation solver loops.
export const CARD_TRUCO_RANK = new Int8Array(40);
export const CARD_SUIT_INDEX = new Int8Array(40);
export const CARD_ENVIDO_VAL = new Int8Array(40);

for (let i = 0; i < 40; i++) {
  const card = DECK[i]!;
  CARD_TRUCO_RANK[i] = card.trucoRank;
  CARD_SUIT_INDEX[i] = SUITS.indexOf(card.suit);
  CARD_ENVIDO_VAL[i] = card.envidoValue;
}

/**
 * Normalized contextual card strength in [0, 1] used for opponent Bayesian modeling.
 */
export const CARD_NORMALIZED_STRENGTH = new Float64Array(40);
const RANK_TO_STRENGTH: Record<number, number> = {
  14: 1.0,  // Ancho de Espada
  13: 0.95, // Ancho de Basto
  12: 0.88, // Siete de Espada
  11: 0.82, // Siete de Oro
  10: 0.72, // Treses
  9: 0.60,  // Doses
  8: 0.48,  // Anchos falsos (1O, 1C)
  7: 0.38,  // Reyes (12)
  6: 0.30,  // Caballos (11)
  5: 0.23,  // Sotas (10)
  4: 0.17,  // Sietes falsos (7B, 7C)
  3: 0.12,  // Seises
  2: 0.07,  // Cincos
  1: 0.02,  // Cuatros
};

for (let i = 0; i < 40; i++) {
  CARD_NORMALIZED_STRENGTH[i] = RANK_TO_STRENGTH[CARD_TRUCO_RANK[i]!] ?? 0.02;
}

export function getCard(index: CardIndex): CardDef {
  const card = DECK[index];
  if (!card) {
    throw new RangeError(`Invalid card index: ${index}`);
  }
  return card;
}

export function findCardIndex(number: CardNumber, suit: Suit): CardIndex {
  const idx = idToIndexMap.get(`${number}-${suit}`);
  if (idx === undefined) {
    throw new RangeError(`Invalid card: ${number} of ${suit}`);
  }
  return idx;
}

export function compareTrucoCards(myCard: CardIndex, oppCard: CardIndex): TrickWinner {
  const myRank = CARD_TRUCO_RANK[myCard]!;
  const oppRank = CARD_TRUCO_RANK[oppCard]!;
  if (myRank > oppRank) return 'me';
  if (oppRank > myRank) return 'opponent';
  return 'parda';
}
