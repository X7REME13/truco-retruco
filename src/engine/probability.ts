import { computeHandLikelihood } from './bayesian';
import { CARD_TRUCO_RANK } from './deck';
import { computeEnvidoFromIndices, computePartialEnvido, doesMeWinEnvido } from './envido';
import {
  getCallBreakEven,
  getEnvidoStakes,
  getNextTurn,
  getResolvedWinnerWithCalls,
  getTrickWinners,
  getTrucoStakes,
} from './rules';
import {
  computeOpponentContextualStrength,
  encodeTrickWinner,
  solveTrucoSubgame,
} from './solver';
import type {
  CallAdvice,
  CardIndex,
  EnvidoBucket,
  HandState,
  MoveEquity,
  OpponentProfile,
  ProbabilityReport,
  ScoreboardState,
  ThreatCard,
} from './types';

const MONTE_CARLO_SAMPLES = 6000;
const EXACT_PAIR_THRESHOLD = 15000;

// Key high-impact cards checked first when ranking threats.
const PRIORITY_THREAT_ORDER: readonly number[] = [
  0,  // 1 Espada
  10, // 1 Basto
  6,  // 7 Espada
  26, // 7 Oro
  2,  // 3 Espada
  12, // 3 Basto
  22, // 3 Oro
  32, // 3 Copa
  1,  // 2 Espada
  11, // 2 Basto
  21, // 2 Oro
  31, // 2 Copa
  20, // 1 Oro
  30, // 1 Copa
];

function createSeededRng(seedInput: number): () => number {
  let state = seedInput >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashHandState(state: HandState): number {
  let h = state.mano === 'me' ? 17 : 31;
  for (const c of state.myHand) h = (Math.imul(h, 43) + (c ?? 99)) | 0;
  for (const s of state.tricks) {
    h = (Math.imul(h, 43) + (s.me ?? 99)) | 0;
    h = (Math.imul(h, 43) + (s.opponent ?? 99)) | 0;
  }
  h = (Math.imul(h, 31) + (state.envido.opponentDeclaredPoints ?? 50)) | 0;
  return h;
}

function nChooseK(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  let res = 1;
  for (let i = 1; i <= k; i++) {
    res = (res * (n - i + 1)) / i;
  }
  return Math.round(res);
}

interface ExtractedHand {
  myKnownAll: CardIndex[];
  myPlayed: CardIndex[];
  myUnplayedKnown: CardIndex[];
  myMissingCount: number;
  oppPlayed: CardIndex[];
  oppMissingCount: number;
  pool: CardIndex[];
  currentTrickIdx: 0 | 1 | 2;
  curMy: number;
  curOpp: number;
  w0: number;
  w1: number;
}

function extractHandContext(state: HandState): ExtractedHand {
  const usedSet = new Set<CardIndex>();
  const myPlayed: CardIndex[] = [];
  const oppPlayed: CardIndex[] = [];

  for (let t = 0; t < 3; t++) {
    const slot = state.tricks[t]!;
    if (slot.me !== null) {
      myPlayed.push(slot.me);
      usedSet.add(slot.me);
    }
    if (slot.opponent !== null) {
      oppPlayed.push(slot.opponent);
      usedSet.add(slot.opponent);
    }
  }

  const myKnownAll: CardIndex[] = [...myPlayed];
  for (const c of state.myHand) {
    if (c !== null && !usedSet.has(c)) {
      myKnownAll.push(c);
      usedSet.add(c);
    }
  }
  const myUnplayedKnown = myKnownAll.filter((c) => !myPlayed.includes(c));

  const pool: CardIndex[] = [];
  for (let i = 0; i < 40; i++) {
    if (!usedSet.has(i)) pool.push(i);
  }

  const trickResults = getTrickWinners(state);
  let currentTrickIdx: 0 | 1 | 2 = 0;
  let curMy = -1;
  let curOpp = -1;

  for (let t = 0; t < 3; t++) {
    const slot = state.tricks[t]!;
    if (slot.me === null || slot.opponent === null) {
      currentTrickIdx = t as 0 | 1 | 2;
      curMy = slot.me ?? -1;
      curOpp = slot.opponent ?? -1;
      break;
    }
    currentTrickIdx = t as 0 | 1 | 2;
    curMy = slot.me;
    curOpp = slot.opponent;
  }

  return {
    myKnownAll,
    myPlayed,
    myUnplayedKnown,
    myMissingCount: Math.max(0, 3 - myKnownAll.length),
    oppPlayed,
    oppMissingCount: Math.max(0, 3 - oppPlayed.length),
    pool,
    currentTrickIdx,
    curMy,
    curOpp,
    w0: encodeTrickWinner(trickResults[0]),
    w1: encodeTrickWinner(trickResults[1]),
  };
}

function buildAdvice(
  state: HandState,
  scoreboard: ScoreboardState,
  trucoWinProb: number,
  envidoWinProb: number | null,
  resolvedWinner: 'me' | 'opponent' | null
): CallAdvice {
  if (resolvedWinner !== null) {
    const trucoStakes = getTrucoStakes(state.truco.level, state.truco.status);
    return {
      action: resolvedWinner === 'me' ? 'VALUE' : 'NEUTRAL',
      callContext: 'truco',
      breakEvenProb: null,
      expectedNetPoints:
        resolvedWinner === 'me'
          ? trucoStakes.activePoints
          : -trucoStakes.activePoints,
      acceptedPoints: trucoStakes.acceptedPoints,
      rejectedPoints: trucoStakes.rejectedPoints,
      summary:
        resolvedWinner === 'me'
          ? `Hand won (+${trucoStakes.activePoints} Truco pts).`
          : `Hand lost (-${trucoStakes.activePoints} Truco pts).`,
    };
  }

  // Prioritize pending opponent Envido call if active.
  if (state.envido.caller === 'opponent' && state.envido.status === 'pending' && envidoWinProb !== null) {
    const { acceptedPoints, rejectedPoints } = getEnvidoStakes(
      state.envido.level,
      scoreboard.me,
      scoreboard.opponent,
      scoreboard.target
    );
    const breakEven = getCallBreakEven(acceptedPoints, rejectedPoints);
    const evAccept = acceptedPoints * (2 * envidoWinProb - 1);
    const evReject = -rejectedPoints;
    const isQuiero = evAccept >= evReject;
    return {
      action: isQuiero ? 'QUIERO' : 'NO_QUIERO',
      callContext: 'envido',
      breakEvenProb: breakEven,
      expectedNetPoints: isQuiero ? evAccept : evReject,
      acceptedPoints,
      rejectedPoints,
      summary: isQuiero
        ? `QUIERO Envido (${(envidoWinProb * 100).toFixed(1)}% vs ${(breakEven * 100).toFixed(1)}% break-even).`
        : `NO QUIERO Envido (${(envidoWinProb * 100).toFixed(1)}% < ${(breakEven * 100).toFixed(1)}% break-even).`,
    };
  }

  // Pending opponent Truco / Retruco / Vale Cuatro call.
  if (state.truco.caller === 'opponent' && state.truco.status === 'pending') {
    const { acceptedPoints, rejectedPoints } = getTrucoStakes(
      state.truco.level,
      state.truco.status
    );
    const breakEven = getCallBreakEven(acceptedPoints, rejectedPoints);
    const evAccept = acceptedPoints * (2 * trucoWinProb - 1);
    const evReject = -rejectedPoints;
    const isQuiero = evAccept >= evReject;
    return {
      action: isQuiero ? 'QUIERO' : 'NO_QUIERO',
      callContext: 'truco',
      breakEvenProb: breakEven,
      expectedNetPoints: isQuiero ? evAccept : evReject,
      acceptedPoints,
      rejectedPoints,
      summary: isQuiero
        ? `QUIERO (${(trucoWinProb * 100).toFixed(1)}% win vs ${(breakEven * 100).toFixed(1)}% break-even).`
        : `NO QUIERO (${(trucoWinProb * 100).toFixed(1)}% < ${(breakEven * 100).toFixed(1)}% break-even).`,
    };
  }

  if (trucoWinProb >= 0.62) {
    return {
      action: 'VALUE',
      callContext: 'truco',
      breakEvenProb: null,
      expectedNetPoints: null,
      acceptedPoints: null,
      rejectedPoints: null,
      summary: `Strong value edge (${(trucoWinProb * 100).toFixed(1)}%): consider pressing Truco.`,
    };
  }

  return {
    action: 'NEUTRAL',
    callContext: null,
    breakEvenProb: null,
    expectedNetPoints: null,
    acceptedPoints: null,
    rejectedPoints: null,
    summary: `Estimated Truco win probability: ${(trucoWinProb * 100).toFixed(1)}%.`,
  };
}

function getBucketIndex(envidoScore: number): number {
  if (envidoScore <= 7) return 0;
  if (envidoScore <= 24) return 1;
  if (envidoScore <= 28) return 2;
  if (envidoScore <= 31) return 3;
  return 4;
}

const BUCKET_LABELS = ['0–7', '20–24', '25–28', '29–31', '32–33'];

/**
 * Evaluates exact combinatorial (or deterministic Monte Carlo when both hands are incomplete)
 * Truco and Envido win probabilities, counterfactual Honest/Bluffer odds, 1-ply optimal card
 * move equities, opponent card threat map, and pot-odds advice.
 */
export function calculateProbabilities(
  state: HandState,
  scoreboard: ScoreboardState
): ProbabilityReport {
  const ctx = extractHandContext(state);
  const trickWinners = getTrickWinners(state);
  const resolvedWinner = getResolvedWinnerWithCalls(state);
  const manoIsMe = state.mano === 'me';
  const myPartialEnvido = computePartialEnvido(ctx.myKnownAll);
  const nextTurn = getNextTurn(state);

  const isMyFullHandKnown = ctx.myMissingCount === 0;
  const isMyTurnWithKnownHand =
    resolvedWinner === null &&
    isMyFullHandKnown &&
    nextTurn !== null &&
    nextTurn.player === 'me' &&
    ctx.myUnplayedKnown.length >= 1;

  // Determine exact vs Monte Carlo mode
  const myCombos = nChooseK(ctx.pool.length, ctx.myMissingCount);
  const oppCombos = nChooseK(
    ctx.pool.length - ctx.myMissingCount,
    ctx.oppMissingCount
  );
  const totalCombos = myCombos * oppCombos;
  const useExact = totalCombos <= EXACT_PAIR_THRESHOLD;

  // Accumulators for Raw (uniform), Honest (NO MENTIROSO), and Bluffer (MENTIROSO)
  let rawSum = 0;
  let honestSum = 0;
  let blufferSum = 0;

  let trucoWinRaw = 0;
  let trucoWinHonest = 0;
  let trucoWinBluffer = 0;

  let envidoWinRaw = 0;
  let envidoWinHonest = 0;
  let envidoWinBluffer = 0;

  // For 1-ply Information-Set Move Equity when it is 'me's turn and my hand is known
  const moveWinRaw = new Float64Array(ctx.myUnplayedKnown.length);
  const moveWinHonest = new Float64Array(ctx.myUnplayedKnown.length);
  const moveWinBluffer = new Float64Array(ctx.myUnplayedKnown.length);

  // Per-card posterior probability that the opponent holds card i in their 3-card hand
  const cardThreatRaw = new Float64Array(40);
  const cardThreatWeight = new Float64Array(40);
  const envidoBucketRaw = new Float64Array(5);
  const envidoBucketWeight = new Float64Array(5);

  let anyHardEvidence = false;
  let anySoftEvidence = false;
  let sampleCount = 0;

  const evaluateWorld = (
    my0: number,
    my1: number,
    my2: number,
    opp0: number,
    opp1: number,
    opp2: number
  ) => {
    sampleCount++;
    const myEnv = computeEnvidoFromIndices(my0, my1, my2);
    const oppEnv = computeEnvidoFromIndices(opp0, opp1, opp2);
    const oppStrength = computeOpponentContextualStrength(
      opp0,
      opp1,
      opp2,
      ctx.oppPlayed,
      trickWinners,
      state
    );

    const likHonest = computeHandLikelihood(
      oppEnv,
      oppStrength,
      myPartialEnvido,
      state,
      'honest'
    );
    const likBluffer = computeHandLikelihood(
      oppEnv,
      oppStrength,
      myPartialEnvido,
      state,
      'bluffer'
    );

    if (likHonest.hasHardEvidence || likBluffer.hasHardEvidence) {
      anyHardEvidence = true;
    }
    if (likHonest.hasSoftEvidence || likBluffer.hasSoftEvidence) {
      anySoftEvidence = true;
    }

    const wH = likHonest.weight;
    const wB = likBluffer.weight;
    const wActive = state.opponentProfile === 'honest' ? wH : wB;

    rawSum += 1;
    honestSum += wH;
    blufferSum += wB;

    // Envido outcome
    const meWonEnv = doesMeWinEnvido(myEnv, oppEnv, state.mano) ? 1 : 0;
    if (meWonEnv === 1) {
      envidoWinRaw += 1;
      envidoWinHonest += wH;
      envidoWinBluffer += wB;
    }

    const bucketIdx = getBucketIndex(oppEnv);
    cardThreatRaw[opp0]! += 1;
    cardThreatRaw[opp1]! += 1;
    cardThreatRaw[opp2]! += 1;
    envidoBucketRaw[bucketIdx]! += 1;

    // Track opponent card holdings and Envido histogram under active posterior
    if (wActive > 0) {
      cardThreatWeight[opp0]! += wActive;
      cardThreatWeight[opp1]! += wActive;
      cardThreatWeight[opp2]! += wActive;
      envidoBucketWeight[bucketIdx]! += wActive;
    }

    if (resolvedWinner !== null) {
      const wVal = resolvedWinner === 'me' ? 1 : 0;
      trucoWinRaw += wVal;
      trucoWinHonest += wVal * wH;
      trucoWinBluffer += wVal * wB;
      return;
    }

    // Compute unplayed card triplets for minimax subgame solver.
    let mu0 = -1;
    let mu1 = -1;
    let mu2 = -1;
    if (!ctx.myPlayed.includes(my0)) mu0 = my0;
    if (!ctx.myPlayed.includes(my1)) mu1 = my1;
    if (!ctx.myPlayed.includes(my2)) mu2 = my2;

    let ou0 = -1;
    let ou1 = -1;
    let ou2 = -1;
    if (!ctx.oppPlayed.includes(opp0)) ou0 = opp0;
    if (!ctx.oppPlayed.includes(opp1)) ou1 = opp1;
    if (!ctx.oppPlayed.includes(opp2)) ou2 = opp2;

    const ddWin = solveTrucoSubgame(
      mu0,
      mu1,
      mu2,
      ou0,
      ou1,
      ou2,
      ctx.currentTrickIdx,
      ctx.curMy,
      ctx.curOpp,
      ctx.w0,
      ctx.w1,
      manoIsMe
    );

    trucoWinRaw += ddWin;
    trucoWinHonest += ddWin * wH;
    trucoWinBluffer += ddWin * wB;

    if (isMyTurnWithKnownHand) {
      const candCount = ctx.myUnplayedKnown.length;
      for (let ci = 0; ci < candCount; ci++) {
        const cand = ctx.myUnplayedKnown[ci]!;
        const cMu0 = mu0 === cand ? -1 : mu0;
        const cMu1 = mu1 === cand ? -1 : mu1;
        const cMu2 = mu2 === cand ? -1 : mu2;

        const candWin = solveTrucoSubgame(
          cMu0,
          cMu1,
          cMu2,
          ou0,
          ou1,
          ou2,
          ctx.currentTrickIdx,
          cand,
          ctx.curOpp,
          ctx.w0,
          ctx.w1,
          manoIsMe
        );

        if (candWin === 1) {
          moveWinRaw[ci]! += 1;
          moveWinHonest[ci]! += wH;
          moveWinBluffer[ci]! += wB;
        }
      }
    }
  };

  if (useExact) {
    // Enumerate myMissingCount cards from pool, and oppMissingCount cards from remainder.
    const pool = ctx.pool;
    const P = pool.length;

    const enumerateOpponent = (
      my0: number,
      my1: number,
      my2: number,
      usedA: number,
      usedB: number,
      usedC: number
    ) => {
      const baseO0 = ctx.oppPlayed[0] ?? -1;
      const baseO1 = ctx.oppPlayed[1] ?? -1;
      const baseO2 = ctx.oppPlayed[2] ?? -1;

      if (ctx.oppMissingCount === 0) {
        evaluateWorld(my0, my1, my2, baseO0, baseO1, baseO2);
        return;
      }

      if (ctx.oppMissingCount === 1) {
        for (let i = 0; i < P; i++) {
          if (i === usedA || i === usedB || i === usedC) continue;
          evaluateWorld(my0, my1, my2, baseO0, baseO1, pool[i]!);
        }
        return;
      }

      if (ctx.oppMissingCount === 2) {
        for (let i = 0; i < P - 1; i++) {
          if (i === usedA || i === usedB || i === usedC) continue;
          const cA = pool[i]!;
          for (let j = i + 1; j < P; j++) {
            if (j === usedA || j === usedB || j === usedC) continue;
            evaluateWorld(my0, my1, my2, baseO0, cA, pool[j]!);
          }
        }
        return;
      }

      // oppMissingCount === 3
      for (let i = 0; i < P - 2; i++) {
        if (i === usedA || i === usedB || i === usedC) continue;
        const cA = pool[i]!;
        for (let j = i + 1; j < P - 1; j++) {
          if (j === usedA || j === usedB || j === usedC) continue;
          const cB = pool[j]!;
          for (let k = j + 1; k < P; k++) {
            if (k === usedA || k === usedB || k === usedC) continue;
            evaluateWorld(my0, my1, my2, cA, cB, pool[k]!);
          }
        }
      }
    };

    const baseM0 = ctx.myKnownAll[0] ?? -1;
    const baseM1 = ctx.myKnownAll[1] ?? -1;
    const baseM2 = ctx.myKnownAll[2] ?? -1;

    if (ctx.myMissingCount === 0) {
      enumerateOpponent(baseM0, baseM1, baseM2, -1, -1, -1);
    } else if (ctx.myMissingCount === 1) {
      for (let i = 0; i < P; i++) {
        enumerateOpponent(baseM0, baseM1, pool[i]!, i, -1, -1);
      }
    } else if (ctx.myMissingCount === 2) {
      for (let i = 0; i < P - 1; i++) {
        for (let j = i + 1; j < P; j++) {
          enumerateOpponent(baseM0, pool[i]!, pool[j]!, i, j, -1);
        }
      }
    } else {
      for (let i = 0; i < P - 2; i++) {
        for (let j = i + 1; j < P - 1; j++) {
          for (let k = j + 1; k < P; k++) {
            enumerateOpponent(pool[i]!, pool[j]!, pool[k]!, i, j, k);
          }
        }
      }
    }
  } else {
    // Deterministic seeded Monte Carlo via partial Fisher-Yates shuffle
    const rng = createSeededRng(hashHandState(state));
    const scratch = new Int8Array(ctx.pool);
    const P = scratch.length;
    const needed = ctx.myMissingCount + ctx.oppMissingCount;

    for (let s = 0; s < MONTE_CARLO_SAMPLES; s++) {
      for (let i = 0; i < needed; i++) {
        const j = i + Math.floor(rng() * (P - i));
        const tmp = scratch[i]!;
        scratch[i] = scratch[j]!;
        scratch[j] = tmp;
      }

      let cursor = 0;
      const m0 = ctx.myKnownAll[0] ?? scratch[cursor++]!;
      const m1 = ctx.myKnownAll[1] ?? scratch[cursor++]!;
      const m2 = ctx.myKnownAll[2] ?? scratch[cursor++]!;

      const o0 = ctx.oppPlayed[0] ?? scratch[cursor++]!;
      const o1 = ctx.oppPlayed[1] ?? scratch[cursor++]!;
      const o2 = ctx.oppPlayed[2] ?? scratch[cursor++]!;

      evaluateWorld(m0, m1, m2, o0, o1, o2);
    }
  }

  // Handle hard evidence contradiction (e.g. declared Envido impossible given played cards)
  const activeWeightSum = state.opponentProfile === 'honest' ? honestSum : blufferSum;
  const evidenceConflict = anyHardEvidence && activeWeightSum <= 0;

  const safeDiv = (num: number, den: number, fallback: number): number =>
    den > 0 ? num / den : fallback;

  let trucoRawWinProb = safeDiv(trucoWinRaw, rawSum, 0.5);
  let trucoHonestWinProb = evidenceConflict
    ? trucoRawWinProb
    : safeDiv(trucoWinHonest, honestSum, trucoRawWinProb);
  let trucoBlufferWinProb = evidenceConflict
    ? trucoRawWinProb
    : safeDiv(trucoWinBluffer, blufferSum, trucoRawWinProb);

  // If it is 'me's turn with full hand known, refine Truco win probability using
  // 1-ply Information-Set optimal move equity rather than double-dummy hindsight.
  const moveEquities: MoveEquity[] = [];
  if (isMyTurnWithKnownHand) {
    const activeDen = state.opponentProfile === 'honest' ? honestSum : blufferSum;
    const activeMoveWins =
      state.opponentProfile === 'honest' ? moveWinHonest : moveWinBluffer;

    let bestRaw = -1;
    let bestHonest = -1;
    let bestBluffer = -1;

    for (let ci = 0; ci < ctx.myUnplayedKnown.length; ci++) {
      const cardIndex = ctx.myUnplayedKnown[ci]!;
      const eqRaw = safeDiv(moveWinRaw[ci]!, rawSum, trucoRawWinProb);
      if (eqRaw > bestRaw) bestRaw = eqRaw;

      if (!evidenceConflict) {
        const eqActive = safeDiv(activeMoveWins[ci]!, activeDen, eqRaw);
        const eqH = safeDiv(moveWinHonest[ci]!, honestSum, eqRaw);
        const eqB = safeDiv(moveWinBluffer[ci]!, blufferSum, eqRaw);
        moveEquities.push({ cardIndex, winProb: eqActive });
        if (eqH > bestHonest) bestHonest = eqH;
        if (eqB > bestBluffer) bestBluffer = eqB;
      } else {
        moveEquities.push({ cardIndex, winProb: eqRaw });
      }
    }

    moveEquities.sort((a, b) => b.winProb - a.winProb);

    if (bestRaw >= 0) trucoRawWinProb = bestRaw;
    if (!evidenceConflict) {
      if (bestHonest >= 0) trucoHonestWinProb = bestHonest;
      if (bestBluffer >= 0) trucoBlufferWinProb = bestBluffer;
    } else {
      trucoHonestWinProb = trucoRawWinProb;
      trucoBlufferWinProb = trucoRawWinProb;
    }
  }

  const trucoWinProb = evidenceConflict
    ? trucoRawWinProb
    : state.opponentProfile === 'honest'
      ? trucoHonestWinProb
      : trucoBlufferWinProb;

  const envidoRawWinProb = safeDiv(envidoWinRaw, rawSum, 0.5);
  const envidoHonestWinProb = evidenceConflict
    ? envidoRawWinProb
    : safeDiv(envidoWinHonest, honestSum, envidoRawWinProb);
  const envidoBlufferWinProb = evidenceConflict
    ? envidoRawWinProb
    : safeDiv(envidoWinBluffer, blufferSum, envidoRawWinProb);
  const envidoWinProb =
    state.opponentProfile === 'honest'
      ? envidoHonestWinProb
      : envidoBlufferWinProb;

  // Build top unseen threat cards sorted by impact * posterior holding probability
  const threatDenom = evidenceConflict ? rawSum : activeWeightSum;
  const threatSource = evidenceConflict ? cardThreatRaw : cardThreatWeight;
  const threats: ThreatCard[] = [];
  if (threatDenom > 0) {
    const oppAlreadyPlayedSet = new Set(ctx.oppPlayed);
    const seenCandidates = new Set<number>();

    for (const cIdx of PRIORITY_THREAT_ORDER) {
      if (!oppAlreadyPlayedSet.has(cIdx) && threatSource[cIdx]! > 0) {
        threats.push({
          cardIndex: cIdx,
          probability: Math.min(1, threatSource[cIdx]! / threatDenom),
        });
        seenCandidates.add(cIdx);
      }
    }

    for (let cIdx = 0; cIdx < 40; cIdx++) {
      if (
        !seenCandidates.has(cIdx) &&
        !oppAlreadyPlayedSet.has(cIdx) &&
        threatSource[cIdx]! > 0
      ) {
        const p = Math.min(1, threatSource[cIdx]! / threatDenom);
        if (p >= 0.14) {
          threats.push({ cardIndex: cIdx, probability: p });
        }
      }
    }

    threats.sort((a, b) => {
      const scoreA = a.probability * (CARD_TRUCO_RANK[a.cardIndex]! / 14);
      const scoreB = b.probability * (CARD_TRUCO_RANK[b.cardIndex]! / 14);
      return scoreB - scoreA;
    });
  }

  const bucketSource = evidenceConflict ? envidoBucketRaw : envidoBucketWeight;
  const bucketTotal = bucketSource.reduce((acc, v) => acc + v, 0);
  const opponentEnvidoBuckets: EnvidoBucket[] = BUCKET_LABELS.map((label, idx) => ({
    label,
    prob: bucketTotal > 0 ? bucketSource[idx]! / bucketTotal : 0,
  }));

  const advice = buildAdvice(
    state,
    scoreboard,
    trucoWinProb,
    envidoWinProb,
    resolvedWinner
  );

  return {
    trucoWinProb,
    trucoRawWinProb,
    trucoHonestWinProb,
    trucoBlufferWinProb,
    envidoWinProb,
    envidoRawWinProb,
    envidoHonestWinProb,
    envidoBlufferWinProb,
    myEnvidoScore: myPartialEnvido,
    handResolvedWinner: resolvedWinner,
    method: useExact ? 'exact' : 'monte-carlo',
    sampleCount,
    bayesianActive: (anyHardEvidence || anySoftEvidence) && !evidenceConflict,
    evidenceConflict,
    moveEquities,
    topThreats: threats.slice(0, 6),
    opponentEnvidoBuckets,
    advice,
  };
}

export function getActiveProfileWinProb(
  report: ProbabilityReport,
  profile: OpponentProfile
): number {
  return profile === 'honest'
    ? report.trucoHonestWinProb
    : report.trucoBlufferWinProb;
}
