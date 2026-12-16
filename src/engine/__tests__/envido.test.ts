import { describe, expect, it } from 'vitest';
import { findCardIndex } from '../deck';
import {
  computeEnvidoFromIndices,
  computePartialEnvido,
  doesMeWinEnvido,
  isValidEnvidoScore,
} from '../envido';

describe('Argentine Truco Envido rules', () => {
  it('computes maximum Envido of 33 with 7 and 6 of the same suit', () => {
    const score = computeEnvidoFromIndices(
      findCardIndex(7, 'espada'),
      findCardIndex(6, 'espada'),
      findCardIndex(1, 'basto')
    );
    expect(score).toBe(33);
  });

  it('computes 20 when pairing two negras (10, 11, 12) of the same suit', () => {
    const score = computeEnvidoFromIndices(
      findCardIndex(10, 'oro'),
      findCardIndex(12, 'oro'),
      findCardIndex(7, 'copa')
    );
    expect(score).toBe(20);
  });

  it('picks the highest two cards when all three share a suit', () => {
    const score = computeEnvidoFromIndices(
      findCardIndex(2, 'basto'),
      findCardIndex(7, 'basto'),
      findCardIndex(5, 'basto')
    );
    expect(score).toBe(32); // 20 + 7 + 5
  });

  it('takes highest pip value (0..7) when no two cards share a suit', () => {
    expect(
      computeEnvidoFromIndices(
        findCardIndex(6, 'espada'),
        findCardIndex(4, 'oro'),
        findCardIndex(12, 'copa')
      )
    ).toBe(6);

    expect(
      computeEnvidoFromIndices(
        findCardIndex(10, 'espada'),
        findCardIndex(11, 'oro'),
        findCardIndex(12, 'copa')
      )
    ).toBe(0);
  });

  it('computes partial Envido when two known cards already match suit', () => {
    expect(
      computePartialEnvido([
        findCardIndex(7, 'copa'),
        findCardIndex(4, 'copa'),
      ])
    ).toBe(31);

    expect(
      computePartialEnvido([
        findCardIndex(7, 'copa'),
        findCardIndex(4, 'oro'),
      ])
    ).toBeNull();
  });

  it('breaks Envido ties strictly in favor of Mano', () => {
    expect(doesMeWinEnvido(29, 29, 'me')).toBe(true);
    expect(doesMeWinEnvido(29, 29, 'opponent')).toBe(false);
    expect(doesMeWinEnvido(30, 29, 'opponent')).toBe(true);
    expect(doesMeWinEnvido(28, 29, 'me')).toBe(false);
  });

  it('validates legal Envido integer totals (0..7 and 20..33)', () => {
    expect(isValidEnvidoScore(0)).toBe(true);
    expect(isValidEnvidoScore(7)).toBe(true);
    expect(isValidEnvidoScore(8)).toBe(false);
    expect(isValidEnvidoScore(19)).toBe(false);
    expect(isValidEnvidoScore(20)).toBe(true);
    expect(isValidEnvidoScore(33)).toBe(true);
    expect(isValidEnvidoScore(34)).toBe(false);
  });
});
