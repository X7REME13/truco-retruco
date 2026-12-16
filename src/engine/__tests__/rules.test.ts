import { describe, expect, it } from 'vitest';
import {
  CARD_TRUCO_RANK,
  DECK,
  compareTrucoCards,
  findCardIndex,
} from '../deck';
import {
  assignCardToMyHand,
  assignCardToTrick,
  clearMyHandSlot,
  createInitialHandState,
  getNextAutoTarget,
} from '../handState';
import {
  getCallBreakEven,
  getEnvidoStakes,
  getNextTurn,
  getTrucoStakes,
  resolveHandWinner,
} from '../rules';
import type { TrickWinner } from '../types';

describe('Spanish deck & Truco rank hierarchy', () => {
  it('contains exactly 40 unique Spanish cards', () => {
    expect(DECK).toHaveLength(40);
    const ids = new Set(DECK.map((c) => c.id));
    expect(ids.size).toBe(40);
  });

  it('orders Truco ranks strictly from 1 Espada down to 4', () => {
    const order = [
      findCardIndex(1, 'espada'),
      findCardIndex(1, 'basto'),
      findCardIndex(7, 'espada'),
      findCardIndex(7, 'oro'),
      findCardIndex(3, 'copa'),
      findCardIndex(2, 'oro'),
      findCardIndex(1, 'oro'),
      findCardIndex(12, 'espada'),
      findCardIndex(11, 'basto'),
      findCardIndex(10, 'oro'),
      findCardIndex(7, 'basto'),
      findCardIndex(6, 'espada'),
      findCardIndex(5, 'copa'),
      findCardIndex(4, 'oro'),
    ];

    for (let i = 0; i < order.length - 1; i++) {
      const high = order[i]!;
      const low = order[i + 1]!;
      expect(CARD_TRUCO_RANK[high]!).toBeGreaterThan(CARD_TRUCO_RANK[low]!);
      expect(compareTrucoCards(high, low)).toBe('me');
      expect(compareTrucoCards(low, high)).toBe('opponent');
    }
  });

  it('treats same-rank non-bravo cards as parda ties', () => {
    expect(
      compareTrucoCards(findCardIndex(3, 'espada'), findCardIndex(3, 'oro'))
    ).toBe('parda');
    expect(
      compareTrucoCards(findCardIndex(1, 'oro'), findCardIndex(1, 'copa'))
    ).toBe('parda');
    expect(
      compareTrucoCards(findCardIndex(7, 'basto'), findCardIndex(7, 'copa'))
    ).toBe('parda');
    expect(
      compareTrucoCards(findCardIndex(4, 'espada'), findCardIndex(4, 'copa'))
    ).toBe('parda');
  });
});

describe('Argentine Truco trick & parda resolution rules', () => {
  const cases: {
    tricks: [TrickWinner | null, TrickWinner | null, TrickWinner | null];
    mano: 'me' | 'opponent';
    expected: 'me' | 'opponent' | null;
  }[] = [
    // Incomplete after 1 trick
    { tricks: ['me', null, null], mano: 'me', expected: null },
    { tricks: ['parda', null, null], mano: 'opponent', expected: null },
    // 2-trick finishes
    { tricks: ['me', 'me', null], mano: 'opponent', expected: 'me' },
    { tricks: ['opponent', 'opponent', null], mano: 'me', expected: 'opponent' },
    { tricks: ['me', 'parda', null], mano: 'opponent', expected: 'me' },
    { tricks: ['opponent', 'parda', null], mano: 'me', expected: 'opponent' },
    { tricks: ['parda', 'me', null], mano: 'opponent', expected: 'me' },
    { tricks: ['parda', 'opponent', null], mano: 'me', expected: 'opponent' },
    // Needs 3rd trick
    { tricks: ['me', 'opponent', null], mano: 'me', expected: null },
    { tricks: ['opponent', 'me', null], mano: 'opponent', expected: null },
    { tricks: ['parda', 'parda', null], mano: 'me', expected: null },
    // 3-trick finishes
    { tricks: ['me', 'opponent', 'me'], mano: 'opponent', expected: 'me' },
    { tricks: ['me', 'opponent', 'opponent'], mano: 'me', expected: 'opponent' },
    { tricks: ['me', 'opponent', 'parda'], mano: 'opponent', expected: 'me' },
    { tricks: ['opponent', 'me', 'parda'], mano: 'me', expected: 'opponent' },
    { tricks: ['parda', 'parda', 'parda'], mano: 'me', expected: 'me' },
    { tricks: ['parda', 'parda', 'parda'], mano: 'opponent', expected: 'opponent' },
  ];

  it('resolves all 17 trick/parda combinations accurately', () => {
    for (const c of cases) {
      expect(resolveHandWinner(c.tricks, c.mano)).toBe(c.expected);
    }
  });
});

describe('Turn tracking & card deduplication state transitions', () => {
  it('follows Mano -> Pie lead order and switches leader when trick winner changes', () => {
    let state = createInitialHandState('me');
    expect(getNextTurn(state)).toEqual({ trickIndex: 0, player: 'me' });

    const myCard1 = findCardIndex(4, 'copa');
    state = assignCardToTrick(state, 0, 'me', myCard1);
    expect(getNextTurn(state)).toEqual({ trickIndex: 0, player: 'opponent' });

    // Opponent wins Primera with 1 de Espada -> opponent leads Segunda!
    const oppCard1 = findCardIndex(1, 'espada');
    state = assignCardToTrick(state, 0, 'opponent', oppCard1);
    expect(getNextTurn(state)).toEqual({ trickIndex: 1, player: 'opponent' });
  });

  it('reverts lead to Mano after a Parda trick', () => {
    let state = createInitialHandState('opponent');
    state = assignCardToTrick(state, 0, 'opponent', findCardIndex(3, 'oro'));
    state = assignCardToTrick(state, 0, 'me', findCardIndex(3, 'espada'));
    expect(getNextTurn(state)).toEqual({ trickIndex: 1, player: 'opponent' });
  });

  it('prevents assigning the same card to both players or duplicate slots', () => {
    const ancho = findCardIndex(1, 'espada');
    let state = createInitialHandState('me');
    state = assignCardToMyHand(state, 0, ancho);
    expect(state.myHand[0]).toBe(ancho);

    // Moving the card into slot 2 removes it from slot 0
    state = assignCardToMyHand(state, 2, ancho);
    expect(state.myHand[0]).toBeNull();
    expect(state.myHand[2]).toBe(ancho);

    // Playing a card as 'me' auto-adds it to myHand; playing it as 'opponent' scrubs it from myHand
    state = assignCardToTrick(state, 0, 'opponent', ancho);
    expect(state.myHand[2]).toBeNull();
    expect(state.tricks[0].opponent).toBe(ancho);

    // Clearing slot 0 of myHand also clears its trick occurrence
    const seven = findCardIndex(7, 'espada');
    state = assignCardToMyHand(state, 0, seven);
    state = assignCardToTrick(state, 0, 'me', seven);
    state = clearMyHandSlot(state, 0);
    expect(state.myHand[0]).toBeNull();
    expect(state.tricks[0].me).toBeNull();
  });

  it('auto-targets My Hand before table cards are played, then switches to table turns', () => {
    let state = createInitialHandState('me');
    expect(getNextAutoTarget(state)).toEqual({ kind: 'myHand', slotIndex: 0 });
    state = assignCardToMyHand(state, 0, findCardIndex(1, 'espada'));
    state = assignCardToMyHand(state, 1, findCardIndex(7, 'espada'));
    state = assignCardToMyHand(state, 2, findCardIndex(3, 'oro'));
    expect(getNextAutoTarget(state)).toEqual({
      kind: 'trick',
      trickIndex: 0,
      player: 'me',
    });
  });
});

describe('Stakes and pot-odds break-even calculations', () => {
  it('computes exact Truco, Retruco, Vale Cuatro, and Envido stakes', () => {
    expect(getTrucoStakes('truco', 'pending')).toEqual({
      acceptedPoints: 2,
      rejectedPoints: 1,
      activePoints: 2,
    });
    expect(getTrucoStakes('retruco', 'rejected')).toEqual({
      acceptedPoints: 3,
      rejectedPoints: 2,
      activePoints: 2,
    });
    expect(getTrucoStakes('vale_cuatro', 'accepted')).toEqual({
      acceptedPoints: 4,
      rejectedPoints: 3,
      activePoints: 4,
    });

    expect(getEnvidoStakes('envido', 5, 10, 30)).toEqual({
      acceptedPoints: 2,
      rejectedPoints: 1,
    });
    expect(getEnvidoStakes('envido_envido', 5, 10, 30)).toEqual({
      acceptedPoints: 4,
      rejectedPoints: 2,
    });
    expect(getEnvidoStakes('real_envido', 5, 10, 30)).toEqual({
      acceptedPoints: 3,
      rejectedPoints: 1,
    });
    expect(getEnvidoStakes('falta_envido', 18, 22, 30)).toEqual({
      acceptedPoints: 8,
      rejectedPoints: 1,
    });
  });

  it('computes exact break-even probabilities p* = (A - R) / (2A)', () => {
    expect(getCallBreakEven(2, 1)).toBeCloseTo(0.25, 8);
    expect(getCallBreakEven(3, 2)).toBeCloseTo(1 / 6, 8);
    expect(getCallBreakEven(4, 3)).toBeCloseTo(0.125, 8);
    expect(getCallBreakEven(3, 1)).toBeCloseTo(1 / 3, 8);
  });
});
