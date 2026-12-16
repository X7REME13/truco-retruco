import { getEnvidoStakes, getTrucoStakes } from './rules';
import type {
  EnvidoCallState,
  EnvidoLevel,
  Player,
  ScoreboardState,
  TrucoCallState,
  TrucoLevel,
} from './types';

export type DialogueStatusTone = 'neutral' | 'pending' | 'accepted' | 'rejected';

export interface TrucoDialogueDescription {
  headline: string;
  subline: string;
  callerLabel: string;
  responder: Player | null;
  canEscalate: TrucoLevel | null;
  statusTone: DialogueStatusTone;
}

export interface EnvidoDialogueDescription {
  headline: string;
  subline: string;
  callerLabel: string;
  responder: Player | null;
  nextRaises: EnvidoLevel[];
  acceptedPoints: number;
  rejectedPoints: number;
  statusTone: DialogueStatusTone;
}

function formatPoints(points: number): string {
  return points === 1 ? '1 pt' : `${points} pts`;
}

/**
 * Returns the UI display label for a player ('Yo' or 'Rival'), or '—' if unset.
 */
export function getPlayerLabel(player: Player | null): string {
  if (player === 'me') return 'Yo';
  if (player === 'opponent') return 'Rival';
  return '—';
}

/**
 * Returns the authentic Argentine Truco label for a TrucoLevel.
 */
export function getTrucoLevelLabel(level: TrucoLevel): string {
  switch (level) {
    case 'none':
      return 'No Call';
    case 'truco':
      return 'Truco';
    case 'retruco':
      return 'Retruco';
    case 'vale_cuatro':
      return 'Vale Cuatro';
  }
}

/**
 * Returns the authentic Argentine Truco label for an EnvidoLevel.
 */
export function getEnvidoLevelLabel(level: EnvidoLevel): string {
  switch (level) {
    case 'none':
      return 'No Call';
    case 'envido':
      return 'Envido';
    case 'envido_envido':
      return 'Envido-Envido';
    case 'real_envido':
      return 'Real Envido';
    case 'falta_envido':
      return 'Falta Envido';
  }
}

/**
 * Returns the opposing player who must respond to a call (or who accepted and holds el quiero).
 */
export function getResponder(caller: Player | null): Player | null {
  if (caller === 'me') return 'opponent';
  if (caller === 'opponent') return 'me';
  return null;
}

/**
 * Returns the next legal Truco escalation level in the sequence:
 * none -> truco -> retruco -> vale_cuatro -> null.
 */
export function getNextTrucoRaise(level: TrucoLevel): TrucoLevel | null {
  switch (level) {
    case 'none':
      return 'truco';
    case 'truco':
      return 'retruco';
    case 'retruco':
      return 'vale_cuatro';
    case 'vale_cuatro':
      return null;
  }
}

/**
 * Returns the legal Envido call/raise options available from the given EnvidoLevel.
 */
export function getNextEnvidoRaises(level: EnvidoLevel): EnvidoLevel[] {
  switch (level) {
    case 'none':
      return ['envido', 'real_envido', 'falta_envido'];
    case 'envido':
      return ['envido_envido', 'real_envido', 'falta_envido'];
    case 'envido_envido':
      return ['real_envido', 'falta_envido'];
    case 'real_envido':
      return ['falta_envido'];
    case 'falta_envido':
      return [];
  }
}

/**
 * Describes the current 2-party Truco call dialogue state, including who called,
 * who responds or holds el quiero, legal escalation, and concise UI copy.
 */
export function describeTrucoDialogue(
  truco: TrucoCallState
): TrucoDialogueDescription {
  if (truco.level === 'none' || truco.status === 'none') {
    return {
      headline: 'No Truco called (1 pt)',
      subline: 'Either player may open with Truco (2 pts).',
      callerLabel: '—',
      responder: null,
      canEscalate: null,
      statusTone: 'neutral',
    };
  }

  const responder = getResponder(truco.caller);
  const callerLabel = getPlayerLabel(truco.caller);
  const levelLabel = getTrucoLevelLabel(truco.level);
  const upperLevel = levelLabel.toUpperCase();
  const stakes = getTrucoStakes(truco.level, truco.status);

  if (truco.status === 'pending') {
    const canEscalate = getNextTrucoRaise(truco.level);
    const raiseHint = canEscalate ? `, or ${getTrucoLevelLabel(canEscalate)}` : '';

    if (truco.caller === 'opponent') {
      return {
        headline: `Rival cantó ${upperLevel} (${formatPoints(stakes.acceptedPoints)}) -> Tu respuesta:`,
        subline: `Yo can say Quiero (${formatPoints(stakes.acceptedPoints)}), No Quiero (+${formatPoints(stakes.rejectedPoints)} to Rival)${raiseHint}.`,
        callerLabel,
        responder,
        canEscalate,
        statusTone: 'pending',
      };
    }

    if (truco.caller === 'me') {
      return {
        headline: `Yo canté ${upperLevel} (${formatPoints(stakes.acceptedPoints)}) -> Respuesta del Rival:`,
        subline: `Rival may say Quiero (${formatPoints(stakes.acceptedPoints)}), No Quiero (+${formatPoints(stakes.rejectedPoints)} to Yo)${raiseHint}.`,
        callerLabel,
        responder,
        canEscalate,
        statusTone: 'pending',
      };
    }

    return {
      headline: `${upperLevel} (${formatPoints(stakes.acceptedPoints)}) — Caller needed`,
      subline: 'Select whether Yo or Rival called this bet.',
      callerLabel,
      responder: null,
      canEscalate,
      statusTone: 'pending',
    };
  }

  if (truco.status === 'accepted') {
    const canEscalate = getNextTrucoRaise(truco.level);
    const holderLabel = getPlayerLabel(responder);

    if (truco.caller === null || responder === null) {
      return {
        headline: `${levelLabel} — Quiero (${formatPoints(stakes.acceptedPoints)})`,
        subline: `Accepted for ${formatPoints(stakes.acceptedPoints)}. Assign caller to track el quiero.`,
        callerLabel,
        responder: null,
        canEscalate,
        statusTone: 'accepted',
      };
    }

    const escalationHint = canEscalate
      ? `Only ${holderLabel} can call ${getTrucoLevelLabel(canEscalate)}.`
      : 'Maximum Truco stake reached.';

    return {
      headline: `${levelLabel} — Quiero (${formatPoints(stakes.acceptedPoints)})`,
      subline: `${callerLabel} called ${levelLabel}; ${holderLabel} said Quiero (holds el quiero). ${escalationHint}`,
      callerLabel,
      responder,
      canEscalate,
      statusTone: 'accepted',
    };
  }

  // status === 'rejected'
  if (truco.caller === null || responder === null) {
    return {
      headline: `${levelLabel} — No Quiero (+${formatPoints(stakes.rejectedPoints)})`,
      subline: `Call rejected (+${formatPoints(stakes.rejectedPoints)}).`,
      callerLabel,
      responder: null,
      canEscalate: null,
      statusTone: 'rejected',
    };
  }

  const folderLabel = getPlayerLabel(responder);
  return {
    headline: `${levelLabel} — No Quiero (+${formatPoints(stakes.rejectedPoints)} to ${callerLabel})`,
    subline: `${folderLabel} folded to ${callerLabel}'s ${levelLabel}. +${formatPoints(stakes.rejectedPoints)} awarded to ${callerLabel}.`,
    callerLabel,
    responder,
    canEscalate: null,
    statusTone: 'rejected',
  };
}

/**
 * Describes the current 2-party Envido call dialogue state, including live Falta Envido
 * stakes derived from the scoreboard, legal raises, and showdown instructions.
 */
export function describeEnvidoDialogue(
  envido: EnvidoCallState,
  scoreboard: ScoreboardState
): EnvidoDialogueDescription {
  if (envido.level === 'none' || envido.status === 'none') {
    const faltaStakes = getEnvidoStakes(
      'falta_envido',
      scoreboard.me,
      scoreboard.opponent,
      scoreboard.target
    );
    return {
      headline: 'No Envido called',
      subline: `Either player may open Envido before Segunda begins (Falta Envido = ${formatPoints(faltaStakes.acceptedPoints)}).`,
      callerLabel: '—',
      responder: null,
      nextRaises: [],
      acceptedPoints: 0,
      rejectedPoints: 0,
      statusTone: 'neutral',
    };
  }

  const stakes = getEnvidoStakes(
    envido.level,
    scoreboard.me,
    scoreboard.opponent,
    scoreboard.target
  );
  const responder = getResponder(envido.caller);
  const callerLabel = getPlayerLabel(envido.caller);
  const levelLabel = getEnvidoLevelLabel(envido.level);
  const upperLevel = levelLabel.toUpperCase();

  if (envido.status === 'pending') {
    const nextRaises = getNextEnvidoRaises(envido.level);
    const raiseHint =
      nextRaises.length > 0
        ? `, or raise to ${nextRaises.map(getEnvidoLevelLabel).join(' / ')}`
        : '';

    if (envido.caller === 'opponent') {
      return {
        headline: `Rival cantó ${upperLevel} (${formatPoints(stakes.acceptedPoints)}) -> Tu respuesta:`,
        subline: `Yo can say Quiero (${formatPoints(stakes.acceptedPoints)}), No Quiero (+${formatPoints(stakes.rejectedPoints)} to Rival)${raiseHint}.`,
        callerLabel,
        responder,
        nextRaises,
        acceptedPoints: stakes.acceptedPoints,
        rejectedPoints: stakes.rejectedPoints,
        statusTone: 'pending',
      };
    }

    if (envido.caller === 'me') {
      return {
        headline: `Yo canté ${upperLevel} (${formatPoints(stakes.acceptedPoints)}) -> Respuesta del Rival:`,
        subline: `Rival may say Quiero (${formatPoints(stakes.acceptedPoints)}), No Quiero (+${formatPoints(stakes.rejectedPoints)} to Yo)${raiseHint}.`,
        callerLabel,
        responder,
        nextRaises,
        acceptedPoints: stakes.acceptedPoints,
        rejectedPoints: stakes.rejectedPoints,
        statusTone: 'pending',
      };
    }

    return {
      headline: `${upperLevel} (${formatPoints(stakes.acceptedPoints)}) — Caller needed`,
      subline: 'Select whether Yo or Rival called Envido.',
      callerLabel,
      responder: null,
      nextRaises,
      acceptedPoints: stakes.acceptedPoints,
      rejectedPoints: stakes.rejectedPoints,
      statusTone: 'pending',
    };
  }

  if (envido.status === 'accepted') {
    const accepterLabel = getPlayerLabel(responder);
    const partyPrefix =
      envido.caller !== null && responder !== null
        ? `${callerLabel} called ${levelLabel}; ${accepterLabel} said Quiero.`
        : `${levelLabel} accepted (${formatPoints(stakes.acceptedPoints)}).`;

    let subline: string;
    if (envido.opponentDeclaredPoints !== null) {
      subline = `${partyPrefix} Rival declared ${envido.opponentDeclaredPoints}. Mano announces points first.`;
    } else if (envido.opponentSonBuenas) {
      subline = `${partyPrefix} Rival dijo "Son buenas". Mano announces points first.`;
    } else {
      subline = `${partyPrefix} Mano announces points first (${formatPoints(stakes.acceptedPoints)}).`;
    }

    return {
      headline: `${levelLabel} — Quiero (${formatPoints(stakes.acceptedPoints)})`,
      subline,
      callerLabel,
      responder,
      nextRaises: [],
      acceptedPoints: stakes.acceptedPoints,
      rejectedPoints: stakes.rejectedPoints,
      statusTone: 'accepted',
    };
  }

  // status === 'rejected'
  if (envido.caller === null || responder === null) {
    return {
      headline: `${levelLabel} — No Quiero (+${formatPoints(stakes.rejectedPoints)})`,
      subline: `Envido rejected (+${formatPoints(stakes.rejectedPoints)}).`,
      callerLabel,
      responder: null,
      nextRaises: [],
      acceptedPoints: stakes.acceptedPoints,
      rejectedPoints: stakes.rejectedPoints,
      statusTone: 'rejected',
    };
  }

  const folderLabel = getPlayerLabel(responder);
  return {
    headline: `${levelLabel} — No Quiero (+${formatPoints(stakes.rejectedPoints)} to ${callerLabel})`,
    subline: `${folderLabel} folded to ${callerLabel}'s ${levelLabel}. +${formatPoints(stakes.rejectedPoints)} awarded to ${callerLabel}.`,
    callerLabel,
    responder,
    nextRaises: [],
    acceptedPoints: stakes.acceptedPoints,
    rejectedPoints: stakes.rejectedPoints,
    statusTone: 'rejected',
  };
}
