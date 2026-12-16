import { describe, expect, it } from 'vitest';
import { findCardIndex } from '../deck';
import {
  assignCardToMyHand,
  assignCardToTrick,
  createInitialHandState,
} from '../handState';
import { calculateProbabilities } from '../probability';
import type { ScoreboardState } from '../types';

const DEFAULT_SCOREBOARD: ScoreboardState = {
  me: 10,
  opponent: 10,
  target: 30,
  meName: 'Yo',
  opponentName: 'Rival',
  history: [],
};

function setupMyHand(
  c0: ReturnType<typeof findCardIndex>,
  c1: ReturnType<typeof findCardIndex>,
  c2: ReturnType<typeof findCardIndex>,
  mano: 'me' | 'opponent' = 'me'
) {
  let state = createInitialHandState(mano);
  state = assignCardToMyHand(state, 0, c0);
  state = assignCardToMyHand(state, 1, c1);
  state = assignCardToMyHand(state, 2, c2);
  return state;
}

describe('Exact combinatorial Truco & Bayesian probability engine', () => {
  it('enumerates exact binomial sample counts as opponent cards are revealed', () => {
    let state = setupMyHand(
      findCardIndex(3, 'espada'),
      findCardIndex(2, 'oro'),
      findCardIndex(5, 'copa'),
      'opponent'
    );

    const p0 = calculateProbabilities(state, DEFAULT_SCOREBOARD);
    expect(p0.method).toBe('exact');
    expect(p0.sampleCount).toBe(7770); // C(37, 3)

    // Opponent leads 1 card on Primera
    state = assignCardToTrick(state, 0, 'opponent', findCardIndex(4, 'basto'));
    const p1 = calculateProbabilities(state, DEFAULT_SCOREBOARD);
    expect(p1.method).toBe('exact');
    expect(p1.sampleCount).toBe(630); // C(36, 2)

    // My card on Primera, opponent wins/plays on Segunda -> 2 opp cards played
    state = assignCardToTrick(state, 0, 'me', findCardIndex(5, 'copa'));
    state = assignCardToTrick(state, 1, 'me', findCardIndex(2, 'oro'));
    state = assignCardToTrick(state, 1, 'opponent', findCardIndex(12, 'espada'));
    const p2 = calculateProbabilities(state, DEFAULT_SCOREBOARD);
    expect(p2.method).toBe('exact');
    expect(p2.sampleCount).toBe(35); // C(35, 1)
  });

  it('guarantees 100% win probability for unbeatable top-3 bravos and 0% for dead hands', () => {
    const unbeatable = setupMyHand(
      findCardIndex(1, 'espada'),
      findCardIndex(1, 'basto'),
      findCardIndex(7, 'espada'),
      'me'
    );
    const repWin = calculateProbabilities(unbeatable, DEFAULT_SCOREBOARD);
    expect(repWin.trucoWinProb).toBe(1);
    expect(repWin.trucoRawWinProb).toBe(1);

    // Dead hand: lost Primera and opponent drops 1 de Espada on Segunda (no cards beat 1E)
    let dead = setupMyHand(
      findCardIndex(4, 'copa'),
      findCardIndex(5, 'oro'),
      findCardIndex(6, 'basto'),
      'me'
    );
    dead = assignCardToTrick(dead, 0, 'me', findCardIndex(4, 'copa'));
    dead = assignCardToTrick(dead, 0, 'opponent', findCardIndex(12, 'espada'));
    dead = assignCardToTrick(dead, 1, 'opponent', findCardIndex(1, 'espada'));
    const repDead = calculateProbabilities(dead, DEFAULT_SCOREBOARD);
    expect(repDead.trucoWinProb).toBe(0);
  });

  it('produces identical Raw, Honest, and Bluffer odds when no call evidence is active', () => {
    const state = setupMyHand(
      findCardIndex(7, 'oro'),
      findCardIndex(6, 'oro'),
      findCardIndex(4, 'copa'),
      'me'
    );
    const rep = calculateProbabilities(state, DEFAULT_SCOREBOARD);
    expect(rep.bayesianActive).toBe(false);
    expect(rep.trucoHonestWinProb).toBeCloseTo(rep.trucoRawWinProb, 9);
    expect(rep.trucoBlufferWinProb).toBeCloseTo(rep.trucoRawWinProb, 9);
    expect(rep.trucoWinProb).toBeCloseTo(rep.trucoRawWinProb, 9);
    expect(rep.envidoHonestWinProb).toBeCloseTo(rep.envidoRawWinProb!, 9);
    expect(rep.envidoBlufferWinProb).toBeCloseTo(rep.envidoRawWinProb!, 9);
  });

  it('shifts Envido and Truco posteriors coherently under NO MENTIROSO vs MENTIROSO', () => {
    let state = setupMyHand(
      findCardIndex(7, 'espada'),
      findCardIndex(12, 'espada'), // 27 Envido
      findCardIndex(4, 'copa'),
      'opponent'
    );
    state.envido = {
      level: 'real_envido',
      caller: 'opponent',
      status: 'pending',
      opponentDeclaredPoints: null,
      opponentSonBuenas: false,
    };

    const repHonest = calculateProbabilities(state, DEFAULT_SCOREBOARD);
    expect(repHonest.bayesianActive).toBe(true);
    // An honest opponent calling Real Envido pushes posterior above 27, dropping our Envido win probability.
    expect(repHonest.envidoHonestWinProb!).toBeLessThan(repHonest.envidoRawWinProb! - 0.15);
    // Under MENTIROSO (bluffer), our 27 Envido recovers substantial equity against air bluffs.
    expect(repHonest.envidoBlufferWinProb!).toBeGreaterThan(repHonest.envidoHonestWinProb! + 0.1);

    // Same pattern for Truco Retruco:
    const trucoState = setupMyHand(
      findCardIndex(3, 'espada'),
      findCardIndex(2, 'oro'),
      findCardIndex(6, 'basto'),
      'me'
    );
    trucoState.truco = {
      level: 'retruco',
      caller: 'opponent',
      status: 'pending',
    };
    trucoState.opponentProfile = 'honest';
    const repRetrucoHonest = calculateProbabilities(trucoState, DEFAULT_SCOREBOARD);

    trucoState.opponentProfile = 'bluffer';
    const repRetrucoBluffer = calculateProbabilities(trucoState, DEFAULT_SCOREBOARD);

    expect(repRetrucoHonest.trucoWinProb).toBeLessThan(repRetrucoHonest.trucoRawWinProb);
    expect(repRetrucoBluffer.trucoWinProb).toBeGreaterThan(repRetrucoHonest.trucoWinProb);
  });

  it('weights only remaining unplayed cards when evaluating late-hand opponent Truco raises', () => {
    // Opponent already spent 1 de Espada on Primera and lost or split, now raises Vale Cuatro on Tercera.
    // Remaining card strength should boost strong unplayed cards like 1 de Basto over weak 4s.
    let state = setupMyHand(
      findCardIndex(3, 'espada'),
      findCardIndex(2, 'oro'),
      findCardIndex(6, 'basto'),
      'me'
    );
    state = assignCardToTrick(state, 0, 'me', findCardIndex(6, 'basto'));
    state = assignCardToTrick(state, 0, 'opponent', findCardIndex(1, 'espada'));
    state = assignCardToTrick(state, 1, 'opponent', findCardIndex(4, 'copa'));
    state = assignCardToTrick(state, 1, 'me', findCardIndex(3, 'espada'));
    state.truco = {
      level: 'vale_cuatro',
      caller: 'opponent',
      status: 'pending',
    };
    state.opponentProfile = 'honest';

    const rep = calculateProbabilities(state, DEFAULT_SCOREBOARD);
    const anchoBastoThreat = rep.topThreats.find(
      (t) => t.cardIndex === findCardIndex(1, 'basto')
    );
    expect(anchoBastoThreat).toBeDefined();
    expect(anchoBastoThreat!.probability).toBeGreaterThan(1 / 35);
    // Notice our 2 de Oro cannot beat 1B/7E/7O/3s, so our honest win rate drops sharply vs raw.
    expect(rep.trucoWinProb).toBeLessThan(rep.trucoRawWinProb);
  });

  it('applies hard Envido constraints and handles impossible declarations gracefully', () => {
    const state = setupMyHand(
      findCardIndex(7, 'oro'),
      findCardIndex(5, 'oro'), // 32 Envido
      findCardIndex(4, 'copa'),
      'me'
    );
    state.envido = {
      level: 'envido',
      caller: 'opponent',
      status: 'accepted',
      opponentDeclaredPoints: 33, // Only 7+6 of same suit -> beats our 32!
      opponentSonBuenas: false,
    };

    const rep33 = calculateProbabilities(state, DEFAULT_SCOREBOARD);
    expect(rep33.evidenceConflict).toBe(false);
    expect(rep33.envidoWinProb).toBe(0);

    // Impossible declaration: we hold 7O/7E/7B, and opponent already played 4C & 5C (at most 32 possible).
    let impossible = setupMyHand(
      findCardIndex(7, 'oro'),
      findCardIndex(7, 'espada'),
      findCardIndex(7, 'basto'),
      'me'
    );
    impossible = assignCardToTrick(impossible, 0, 'me', findCardIndex(7, 'oro'));
    impossible = assignCardToTrick(impossible, 0, 'opponent', findCardIndex(4, 'copa'));
    impossible = assignCardToTrick(impossible, 1, 'me', findCardIndex(7, 'espada'));
    impossible = assignCardToTrick(impossible, 1, 'opponent', findCardIndex(5, 'copa'));
    impossible.envido = {
      level: 'envido',
      caller: 'opponent',
      status: 'accepted',
      opponentDeclaredPoints: 33,
      opponentSonBuenas: false,
    };

    const repConflict = calculateProbabilities(impossible, DEFAULT_SCOREBOARD);
    expect(repConflict.evidenceConflict).toBe(true);
    expect(Number.isNaN(repConflict.trucoWinProb)).toBe(false);
    expect(repConflict.topThreats.length).toBeGreaterThan(0);
  });

  it('generates pot-odds QUIERO / NO QUIERO advice around exact break-even thresholds', () => {
    const state = setupMyHand(
      findCardIndex(3, 'espada'),
      findCardIndex(2, 'oro'),
      findCardIndex(12, 'copa'),
      'me'
    );
    state.truco = {
      level: 'truco',
      caller: 'opponent',
      status: 'pending',
    };
    const rep = calculateProbabilities(state, DEFAULT_SCOREBOARD);
    expect(rep.advice.callContext).toBe('truco');
    expect(rep.advice.breakEvenProb).toBeCloseTo(0.25, 8);
    expect(rep.advice.action).toBe(
      rep.trucoWinProb >= 0.25 ? 'QUIERO' : 'NO_QUIERO'
    );
  });

  it('executes a full 7,770-hand evaluation in well under 100ms', () => {
    const state = setupMyHand(
      findCardIndex(1, 'oro'),
      findCardIndex(7, 'copa'),
      findCardIndex(3, 'basto'),
      'me'
    );
    const start = performance.now();
    const rep = calculateProbabilities(state, DEFAULT_SCOREBOARD);
    const elapsed = performance.now() - start;

    expect(rep.sampleCount).toBe(7770);
    expect(rep.moveEquities).toHaveLength(3);
    expect(elapsed).toBeLessThan(100);
  });
});
