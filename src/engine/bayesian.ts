import { doesMeWinEnvido } from './envido';
import type { HandState, OpponentProfile } from './types';

function sigmoid(z: number): number {
  if (z >= 25) return 1;
  if (z <= -25) return 0;
  return 1 / (1 + Math.exp(-z));
}

export interface LikelihoodResult {
  weight: number;
  hasHardEvidence: boolean;
  hasSoftEvidence: boolean;
}

/**
 * Computes the Bayesian likelihood P(observed calls & declarations | opponent hand H, profile)
 * for a candidate 3-card opponent hand.
 *
 * - Hard constraints (exact Envido points declared or "Son buenas") filter invalid hands to weight 0.
 * - Soft constraints (Envido/Truco calls, escalations, and accepts) weight hands via calibrated
 *   logistic response curves under NO MENTIROSO (honest) vs MENTIROSO (bluffer).
 */
export function computeHandLikelihood(
  oppEnvido: number,
  oppTrucoStrength: number,
  myKnownEnvido: number | null,
  state: HandState,
  profile: OpponentProfile
): LikelihoodResult {
  let weight = 1;
  let hasHardEvidence = false;
  let hasSoftEvidence = false;

  const envido = state.envido;

  // 1. Hard Envido constraints (post-showdown)
  if (envido.opponentDeclaredPoints !== null) {
    hasHardEvidence = true;
    if (oppEnvido !== envido.opponentDeclaredPoints) {
      return { weight: 0, hasHardEvidence: true, hasSoftEvidence: false };
    }
  } else if (envido.opponentSonBuenas && myKnownEnvido !== null) {
    hasHardEvidence = true;
    // "Son buenas" means my Envido strictly beat the opponent's Envido (accounting for Mano).
    if (!doesMeWinEnvido(myKnownEnvido, oppEnvido, state.mano)) {
      return { weight: 0, hasHardEvidence: true, hasSoftEvidence: false };
    }
  }

  // 2. Soft Envido behavioral evidence
  // Applies whenever the opponent initiated, escalated, or accepted an Envido bet,
  // or rejected an Envido bet (which reveals low Envido points).
  const oppActedInEnvido =
    envido.level !== 'none' &&
    (envido.caller === 'opponent' ||
      (envido.caller === 'me' &&
        (envido.status === 'accepted' || envido.status === 'rejected')));

  if (oppActedInEnvido) {
    hasSoftEvidence = true;

    if (envido.caller === 'me' && envido.status === 'rejected') {
      // Opponent folded to our Envido -> strongly skewed toward < 26 Envido.
      const rejectProb =
        profile === 'honest'
          ? sigmoid((25.5 - oppEnvido) / 1.8) * 0.94 + 0.02
          : sigmoid((24.0 - oppEnvido) / 2.4) * 0.88 + 0.03;
      weight *= rejectProb;
    } else {
      // Opponent called or accepted Envido -> skew toward higher Envido based on level & profile.
      if (envido.level === 'envido') {
        if (profile === 'honest') {
          weight *= sigmoid((oppEnvido - 25.5) / 2.1) * 0.94 + 0.03;
        } else {
          // Bluffer: calls wide (22+) plus polarized pure air bluffs (< 20)
          const valuePart = sigmoid((oppEnvido - 22.0) / 2.6) * 0.72;
          const airBluff = oppEnvido <= 7 ? 0.28 : 0.06;
          weight *= Math.min(1, valuePart + airBluff);
        }
      } else if (envido.level === 'envido_envido') {
        if (profile === 'honest') {
          weight *= sigmoid((oppEnvido - 28.0) / 1.6) * 0.95 + 0.02;
        } else {
          const valuePart = sigmoid((oppEnvido - 25.0) / 2.4) * 0.68;
          const airBluff = oppEnvido <= 7 ? 0.24 : 0.05;
          weight *= Math.min(1, valuePart + airBluff);
        }
      } else if (envido.level === 'real_envido') {
        if (profile === 'honest') {
          weight *= sigmoid((oppEnvido - 29.0) / 1.4) * 0.95 + 0.015;
        } else {
          const valuePart = sigmoid((oppEnvido - 26.0) / 2.3) * 0.65;
          const airBluff = oppEnvido <= 7 ? 0.22 : 0.05;
          weight *= Math.min(1, valuePart + airBluff);
        }
      } else if (envido.level === 'falta_envido') {
        if (profile === 'honest') {
          weight *= sigmoid((oppEnvido - 30.2) / 1.2) * 0.96 + 0.01;
        } else {
          const valuePart = sigmoid((oppEnvido - 27.5) / 2.0) * 0.62;
          const airBluff = oppEnvido <= 7 ? 0.20 : 0.04;
          weight *= Math.min(1, valuePart + airBluff);
        }
      }
    }
  }

  // 3. Soft Truco behavioral evidence
  const truco = state.truco;
  const oppCalledTruco = truco.level !== 'none' && truco.caller === 'opponent';
  const oppAcceptedMyTruco =
    truco.level !== 'none' && truco.caller === 'me' && truco.status === 'accepted';
  const oppRejectedMyTruco =
    truco.level !== 'none' && truco.caller === 'me' && truco.status === 'rejected';

  if (oppCalledTruco || oppAcceptedMyTruco) {
    hasSoftEvidence = true;
    const s = oppTrucoStrength;

    if (truco.level === 'truco') {
      if (profile === 'honest') {
        weight *= sigmoid((s - 0.56) / 0.11) * 0.92 + 0.03;
      } else {
        // Polarized + loose: value/semi-bluff above 0.42 + active weak-hand bluff mass below 0.32
        const valueCurve = sigmoid((s - 0.42) / 0.13) * 0.68;
        const bluffBump = 0.28 * Math.exp(-Math.pow((s - 0.18) / 0.14, 2));
        weight *= Math.min(1, valueCurve + bluffBump + 0.05);
      }
    } else if (truco.level === 'retruco') {
      if (profile === 'honest') {
        weight *= sigmoid((s - 0.68) / 0.10) * 0.94 + 0.02;
      } else {
        const valueCurve = sigmoid((s - 0.52) / 0.13) * 0.65;
        const bluffBump = 0.30 * Math.exp(-Math.pow((s - 0.16) / 0.13, 2));
        weight *= Math.min(1, valueCurve + bluffBump + 0.04);
      }
    } else if (truco.level === 'vale_cuatro') {
      if (profile === 'honest') {
        weight *= sigmoid((s - 0.78) / 0.09) * 0.95 + 0.015;
      } else {
        const valueCurve = sigmoid((s - 0.60) / 0.13) * 0.62;
        const bluffBump = 0.32 * Math.exp(-Math.pow((s - 0.15) / 0.13, 2));
        weight *= Math.min(1, valueCurve + bluffBump + 0.03);
      }
    }
  } else if (oppRejectedMyTruco) {
    hasSoftEvidence = true;
    const s = oppTrucoStrength;
    weight *=
      profile === 'honest'
        ? sigmoid((0.52 - s) / 0.11) * 0.92 + 0.02
        : sigmoid((0.44 - s) / 0.13) * 0.88 + 0.03;
  }

  return { weight, hasHardEvidence, hasSoftEvidence };
}
