import { describe, expect, it } from 'vitest';
import { findCardIndex } from '../deck';
import {
  assignCardToMyHand,
  assignCardToTrick,
  createInitialHandState,
} from '../handState';
import {
  DEFAULT_UI_PREFS,
  deserializeSession,
  sanitizeHandState,
  sanitizeScoreboard,
  serializeSession,
} from '../persistence';

describe('Validated localStorage F5 session persistence', () => {
  it('round-trips complete handState, history, and UI preferences cleanly', () => {
    const c0 = findCardIndex(1, 'espada');
    const c1 = findCardIndex(7, 'oro');
    const c2 = findCardIndex(3, 'basto');
    const opp0 = findCardIndex(1, 'basto');

    const prevHand = assignCardToMyHand(createInitialHandState('opponent'), 0, c0);
    let hand = assignCardToMyHand(prevHand, 1, c1);
    hand = assignCardToMyHand(hand, 2, c2);
    hand = assignCardToTrick(hand, 0, 'opponent', opp0);
    hand.opponentProfile = 'bluffer';
    hand.envido = {
      level: 'real_envido',
      caller: 'opponent',
      status: 'accepted',
      opponentDeclaredPoints: 29,
      opponentSonBuenas: false,
    };
    hand.truco = {
      level: 'retruco',
      caller: 'me',
      status: 'pending',
    };

    const json = serializeSession({
      handState: hand,
      handHistory: [prevHand],
      uiPrefs: {
        layoutPref: 'flex',
        hideCards: true,
        stealthHud: true,
        coverMode: false,
        flipPublicPane: true,
        selectedSuit: 'oro',
      },
    });

    const restored = deserializeSession(json);
    expect(restored.version).toBe(1);
    expect(restored.handState).toEqual(hand);
    expect(restored.handHistory).toEqual([prevHand]);
    expect(restored.uiPrefs).toEqual({
      layoutPref: 'flex',
      hideCards: true,
      stealthHud: true,
      coverMode: false,
      flipPublicPane: true,
      selectedSuit: 'oro',
    });
  });

  it('falls back safely on null, corrupted JSON, invalid enums, and out-of-range cards', () => {
    const empty = deserializeSession(null);
    expect(empty.handState).toEqual(createInitialHandState('me'));
    expect(empty.uiPrefs).toEqual(DEFAULT_UI_PREFS);

    const corrupt = deserializeSession('{not-valid-json');
    expect(corrupt.handState).toEqual(createInitialHandState('me'));
    expect(corrupt.uiPrefs).toEqual(DEFAULT_UI_PREFS);

    const invalidTypes = deserializeSession(
      JSON.stringify({
        handState: {
          mano: 'alien',
          opponentProfile: 'mindreader',
          myHand: [-1, 40, 12.5],
          tricks: [
            { me: 'bad', opponent: 999 },
            { me: null, opponent: 5 },
          ],
          envido: {
            level: 'super_envido',
            caller: 'nobody',
            status: 'invalid',
            opponentDeclaredPoints: 99,
            opponentSonBuenas: 'yes',
          },
          truco: {
            level: 'vale_ocho',
            caller: 'me',
            status: 'accepted',
          },
        },
        uiPrefs: {
          layoutPref: 'vr',
          hideCards: 'nope',
          selectedSuit: 'hearts',
        },
      })
    );

    expect(invalidTypes.handState.mano).toBe('me');
    expect(invalidTypes.handState.opponentProfile).toBe('honest');
    expect(invalidTypes.handState.myHand).toEqual([null, null, null]);
    expect(invalidTypes.handState.tricks[0]).toEqual({ me: null, opponent: null });
    expect(invalidTypes.handState.tricks[1]).toEqual({ me: null, opponent: 5 });
    expect(invalidTypes.handState.envido).toEqual({
      level: 'none',
      caller: null,
      status: 'none',
      opponentDeclaredPoints: null,
      opponentSonBuenas: false,
    });
    expect(invalidTypes.handState.truco).toEqual({
      level: 'none',
      caller: null,
      status: 'none',
    });
    expect(invalidTypes.uiPrefs).toEqual(DEFAULT_UI_PREFS);
  });

  it('scrubs duplicate card indices across myHand and tricks', () => {
    const sanitized = sanitizeHandState({
      mano: 'me',
      myHand: [0, 0, 10],
      tricks: [
        { me: 0, opponent: 0 }, // 0 already in myHand -> scrubbed from opponent
        { me: 0, opponent: 10 }, // duplicate me: 0 scrubbed, opponent: 10 already in myHand -> scrubbed
        { me: 10, opponent: 20 },
      ],
    });

    expect(sanitized.myHand).toEqual([0, null, 10]);
    expect(sanitized.tricks[0]).toEqual({ me: 0, opponent: null });
    expect(sanitized.tricks[1]).toEqual({ me: null, opponent: null });
    expect(sanitized.tricks[2]).toEqual({ me: 10, opponent: 20 });
  });

  it('sanitizes scoreboard values within target bounds', () => {
    const sb = sanitizeScoreboard({
      me: 45,
      opponent: -3,
      target: 15,
      meName: '  ',
      opponentName: 'Carlos',
      history: [{ player: 'me', delta: 2, reason: 'Truco', meAfter: 18, opponentAfter: 0 }],
    });

    expect(sb.target).toBe(15);
    expect(sb.me).toBe(15);
    expect(sb.opponent).toBe(0);
    expect(sb.meName).toBe('Yo');
    expect(sb.opponentName).toBe('Carlos');
    expect(sb.history[0]!.meAfter).toBe(15);
  });
});
