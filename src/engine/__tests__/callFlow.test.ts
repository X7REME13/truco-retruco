import { describe, expect, it } from 'vitest';
import {
  describeEnvidoDialogue,
  describeTrucoDialogue,
  getEnvidoLevelLabel,
  getNextEnvidoRaises,
  getNextTrucoRaise,
  getPlayerLabel,
  getResponder,
  getTrucoLevelLabel,
} from '../callFlow';
import { createInitialHandState } from '../handState';
import { DEFAULT_SCOREBOARD, sanitizeHandState } from '../persistence';
import type { ScoreboardState } from '../types';

function makeScoreboard(overrides: Partial<ScoreboardState> = {}): ScoreboardState {
  return {
    ...DEFAULT_SCOREBOARD,
    history: [],
    ...overrides,
  };
}

describe('2-party call flow helpers', () => {
  it('resolves responder opposite to caller', () => {
    expect(getResponder('me')).toBe('opponent');
    expect(getResponder('opponent')).toBe('me');
    expect(getResponder(null)).toBeNull();
  });

  it('provides display labels for players and authentic call levels', () => {
    expect(getPlayerLabel('me')).toBe('Yo');
    expect(getPlayerLabel('opponent')).toBe('Rival');
    expect(getPlayerLabel(null)).toBe('—');

    expect(getTrucoLevelLabel('none')).toBe('No Call');
    expect(getTrucoLevelLabel('truco')).toBe('Truco');
    expect(getTrucoLevelLabel('retruco')).toBe('Retruco');
    expect(getTrucoLevelLabel('vale_cuatro')).toBe('Vale Cuatro');

    expect(getEnvidoLevelLabel('none')).toBe('No Call');
    expect(getEnvidoLevelLabel('envido')).toBe('Envido');
    expect(getEnvidoLevelLabel('envido_envido')).toBe('Envido-Envido');
    expect(getEnvidoLevelLabel('real_envido')).toBe('Real Envido');
    expect(getEnvidoLevelLabel('falta_envido')).toBe('Falta Envido');
  });

  it('computes legal next Truco escalations up to Vale Cuatro', () => {
    expect(getNextTrucoRaise('none')).toBe('truco');
    expect(getNextTrucoRaise('truco')).toBe('retruco');
    expect(getNextTrucoRaise('retruco')).toBe('vale_cuatro');
    expect(getNextTrucoRaise('vale_cuatro')).toBeNull();
  });

  it('computes legal Envido opening calls and raises at every level', () => {
    expect(getNextEnvidoRaises('none')).toEqual([
      'envido',
      'real_envido',
      'falta_envido',
    ]);
    expect(getNextEnvidoRaises('envido')).toEqual([
      'envido_envido',
      'real_envido',
      'falta_envido',
    ]);
    expect(getNextEnvidoRaises('envido_envido')).toEqual([
      'real_envido',
      'falta_envido',
    ]);
    expect(getNextEnvidoRaises('real_envido')).toEqual(['falta_envido']);
    expect(getNextEnvidoRaises('falta_envido')).toEqual([]);
  });
});

describe('describeTrucoDialogue', () => {
  it('describes idle Truco state cleanly', () => {
    const desc = describeTrucoDialogue({
      level: 'none',
      caller: null,
      status: 'none',
    });

    expect(desc.statusTone).toBe('neutral');
    expect(desc.responder).toBeNull();
    expect(desc.canEscalate).toBeNull();
    expect(desc.callerLabel).toBe('—');
    expect(desc.headline).toContain('1 pt');
  });

  it('describes pending Truco calls from Rival and from Yo with exact response turns', () => {
    const oppCalled = describeTrucoDialogue({
      level: 'truco',
      caller: 'opponent',
      status: 'pending',
    });
    expect(oppCalled.statusTone).toBe('pending');
    expect(oppCalled.callerLabel).toBe('Rival');
    expect(oppCalled.responder).toBe('me');
    expect(oppCalled.canEscalate).toBe('retruco');
    expect(oppCalled.headline).toBe('Rival cantó TRUCO (2 pts) -> Tu respuesta:');

    const meCalled = describeTrucoDialogue({
      level: 'truco',
      caller: 'me',
      status: 'pending',
    });
    expect(meCalled.statusTone).toBe('pending');
    expect(meCalled.callerLabel).toBe('Yo');
    expect(meCalled.responder).toBe('opponent');
    expect(meCalled.canEscalate).toBe('retruco');
    expect(meCalled.headline).toBe('Yo canté TRUCO (2 pts) -> Respuesta del Rival:');

    const retrucoPending = describeTrucoDialogue({
      level: 'retruco',
      caller: 'me',
      status: 'pending',
    });
    expect(retrucoPending.canEscalate).toBe('vale_cuatro');
    expect(retrucoPending.headline).toBe(
      'Yo canté RETRUCO (3 pts) -> Respuesta del Rival:'
    );

    const valeCuatroPending = describeTrucoDialogue({
      level: 'vale_cuatro',
      caller: 'opponent',
      status: 'pending',
    });
    expect(valeCuatroPending.canEscalate).toBeNull();
    expect(valeCuatroPending.headline).toBe(
      'Rival cantó VALE CUATRO (4 pts) -> Tu respuesta:'
    );
  });

  it('tracks el quiero holder and legal escalation when Truco is accepted', () => {
    const rivalCalledMeQuiero = describeTrucoDialogue({
      level: 'truco',
      caller: 'opponent',
      status: 'accepted',
    });
    expect(rivalCalledMeQuiero.statusTone).toBe('accepted');
    expect(rivalCalledMeQuiero.callerLabel).toBe('Rival');
    expect(rivalCalledMeQuiero.responder).toBe('me');
    expect(rivalCalledMeQuiero.canEscalate).toBe('retruco');
    expect(rivalCalledMeQuiero.subline).toContain('Yo said Quiero');
    expect(rivalCalledMeQuiero.subline).toContain('el quiero');
    expect(rivalCalledMeQuiero.subline).toContain('Only Yo can call Retruco');

    const meCalledRivalQuiero = describeTrucoDialogue({
      level: 'retruco',
      caller: 'me',
      status: 'accepted',
    });
    expect(meCalledRivalQuiero.responder).toBe('opponent');
    expect(meCalledRivalQuiero.canEscalate).toBe('vale_cuatro');
    expect(meCalledRivalQuiero.subline).toContain('Rival said Quiero');
    expect(meCalledRivalQuiero.subline).toContain(
      'Only Rival can call Vale Cuatro'
    );

    const maxAccepted = describeTrucoDialogue({
      level: 'vale_cuatro',
      caller: 'opponent',
      status: 'accepted',
    });
    expect(maxAccepted.canEscalate).toBeNull();
    expect(maxAccepted.headline).toBe('Vale Cuatro — Quiero (4 pts)');
  });

  it('states who folded and exact points awarded when Truco is rejected', () => {
    const rivalFolded = describeTrucoDialogue({
      level: 'truco',
      caller: 'me',
      status: 'rejected',
    });
    expect(rivalFolded.statusTone).toBe('rejected');
    expect(rivalFolded.responder).toBe('opponent');
    expect(rivalFolded.canEscalate).toBeNull();
    expect(rivalFolded.headline).toBe('Truco — No Quiero (+1 pt to Yo)');
    expect(rivalFolded.subline).toContain('Rival folded');

    const meFoldedRetruco = describeTrucoDialogue({
      level: 'retruco',
      caller: 'opponent',
      status: 'rejected',
    });
    expect(meFoldedRetruco.responder).toBe('me');
    expect(meFoldedRetruco.headline).toBe(
      'Retruco — No Quiero (+2 pts to Rival)'
    );
    expect(meFoldedRetruco.subline).toContain('Yo folded');

    const meFoldedValeCuatro = describeTrucoDialogue({
      level: 'vale_cuatro',
      caller: 'opponent',
      status: 'rejected',
    });
    expect(meFoldedValeCuatro.headline).toBe(
      'Vale Cuatro — No Quiero (+3 pts to Rival)'
    );
  });

  it('handles defensive null caller gracefully without throwing', () => {
    const orphanPending = describeTrucoDialogue({
      level: 'truco',
      caller: null,
      status: 'pending',
    });
    expect(orphanPending.responder).toBeNull();
    expect(orphanPending.statusTone).toBe('pending');

    const orphanRejected = describeTrucoDialogue({
      level: 'truco',
      caller: null,
      status: 'rejected',
    });
    expect(orphanRejected.responder).toBeNull();
    expect(orphanRejected.canEscalate).toBeNull();
  });
});

describe('describeEnvidoDialogue', () => {
  it('describes idle Envido state and surfaces live Falta Envido stakes', () => {
    const sb = makeScoreboard({ me: 18, opponent: 22, target: 30 });
    const idle = describeEnvidoDialogue(
      {
        level: 'none',
        caller: null,
        status: 'none',
        opponentDeclaredPoints: null,
        opponentSonBuenas: false,
      },
      sb
    );

    expect(idle.statusTone).toBe('neutral');
    expect(idle.responder).toBeNull();
    expect(idle.nextRaises).toEqual([]);
    expect(idle.acceptedPoints).toBe(0);
    expect(idle.rejectedPoints).toBe(0);
    expect(idle.subline).toContain('8 pts');
  });

  it('describes pending Envido calls with exact stakes and legal raise ladders', () => {
    const sb = makeScoreboard({ me: 10, opponent: 14, target: 30 });

    const envido = describeEnvidoDialogue(
      {
        level: 'envido',
        caller: 'opponent',
        status: 'pending',
        opponentDeclaredPoints: null,
        opponentSonBuenas: false,
      },
      sb
    );
    expect(envido.statusTone).toBe('pending');
    expect(envido.responder).toBe('me');
    expect(envido.acceptedPoints).toBe(2);
    expect(envido.rejectedPoints).toBe(1);
    expect(envido.nextRaises).toEqual([
      'envido_envido',
      'real_envido',
      'falta_envido',
    ]);
    expect(envido.headline).toBe('Rival cantó ENVIDO (2 pts) -> Tu respuesta:');

    const envidoEnvido = describeEnvidoDialogue(
      {
        level: 'envido_envido',
        caller: 'me',
        status: 'pending',
        opponentDeclaredPoints: null,
        opponentSonBuenas: false,
      },
      sb
    );
    expect(envidoEnvido.responder).toBe('opponent');
    expect(envidoEnvido.acceptedPoints).toBe(4);
    expect(envidoEnvido.rejectedPoints).toBe(2);
    expect(envidoEnvido.nextRaises).toEqual(['real_envido', 'falta_envido']);
    expect(envidoEnvido.headline).toBe(
      'Yo canté ENVIDO-ENVIDO (4 pts) -> Respuesta del Rival:'
    );

    const realEnvido = describeEnvidoDialogue(
      {
        level: 'real_envido',
        caller: 'opponent',
        status: 'pending',
        opponentDeclaredPoints: null,
        opponentSonBuenas: false,
      },
      sb
    );
    expect(realEnvido.acceptedPoints).toBe(3);
    expect(realEnvido.rejectedPoints).toBe(1);
    expect(realEnvido.nextRaises).toEqual(['falta_envido']);

    const faltaEnvido = describeEnvidoDialogue(
      {
        level: 'falta_envido',
        caller: 'me',
        status: 'pending',
        opponentDeclaredPoints: null,
        opponentSonBuenas: false,
      },
      makeScoreboard({ me: 12, opponent: 9, target: 15 })
    );
    expect(faltaEnvido.acceptedPoints).toBe(3);
    expect(faltaEnvido.rejectedPoints).toBe(1);
    expect(faltaEnvido.nextRaises).toEqual([]);
    expect(faltaEnvido.headline).toBe(
      'Yo canté FALTA ENVIDO (3 pts) -> Respuesta del Rival:'
    );
  });

  it('describes accepted Envido showdown and rejected Envido outcomes cleanly', () => {
    const sb = makeScoreboard({ me: 5, opponent: 5, target: 30 });

    const acceptedPlain = describeEnvidoDialogue(
      {
        level: 'real_envido',
        caller: 'opponent',
        status: 'accepted',
        opponentDeclaredPoints: null,
        opponentSonBuenas: false,
      },
      sb
    );
    expect(acceptedPlain.statusTone).toBe('accepted');
    expect(acceptedPlain.nextRaises).toEqual([]);
    expect(acceptedPlain.acceptedPoints).toBe(3);
    expect(acceptedPlain.subline).toContain('Mano announces points first');

    const acceptedDeclared = describeEnvidoDialogue(
      {
        level: 'envido',
        caller: 'me',
        status: 'accepted',
        opponentDeclaredPoints: 29,
        opponentSonBuenas: false,
      },
      sb
    );
    expect(acceptedDeclared.subline).toContain('Rival declared 29');
    expect(acceptedDeclared.subline).toContain('Mano announces points first');

    const acceptedSonBuenas = describeEnvidoDialogue(
      {
        level: 'envido',
        caller: 'opponent',
        status: 'accepted',
        opponentDeclaredPoints: null,
        opponentSonBuenas: true,
      },
      sb
    );
    expect(acceptedSonBuenas.subline).toContain('Son buenas');

    const rejectedEnvidoEnvido = describeEnvidoDialogue(
      {
        level: 'envido_envido',
        caller: 'me',
        status: 'rejected',
        opponentDeclaredPoints: null,
        opponentSonBuenas: false,
      },
      sb
    );
    expect(rejectedEnvidoEnvido.statusTone).toBe('rejected');
    expect(rejectedEnvidoEnvido.nextRaises).toEqual([]);
    expect(rejectedEnvidoEnvido.headline).toBe(
      'Envido-Envido — No Quiero (+2 pts to Yo)'
    );
    expect(rejectedEnvidoEnvido.subline).toContain('Rival folded');
  });

  it('remains 100% compatible with persistence.ts HandState sanitization', () => {
    const hand = createInitialHandState('me');
    hand.truco = { level: 'retruco', caller: 'opponent', status: 'accepted' };
    hand.envido = {
      level: 'falta_envido',
      caller: 'me',
      status: 'pending',
      opponentDeclaredPoints: null,
      opponentSonBuenas: false,
    };

    const sanitized = sanitizeHandState(hand);
    expect(sanitized.truco).toEqual(hand.truco);
    expect(sanitized.envido).toEqual(hand.envido);

    const trucoDesc = describeTrucoDialogue(sanitized.truco);
    expect(trucoDesc.responder).toBe('me');
    expect(trucoDesc.canEscalate).toBe('vale_cuatro');

    const envidoDesc = describeEnvidoDialogue(
      sanitized.envido,
      makeScoreboard({ me: 29, opponent: 20, target: 30 })
    );
    expect(envidoDesc.acceptedPoints).toBe(1);
    expect(envidoDesc.responder).toBe('opponent');
  });
});
