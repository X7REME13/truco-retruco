export type Suit = 'espada' | 'basto' | 'oro' | 'copa';

export type CardNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 10 | 11 | 12;

export type CardIndex = number; // Integer index in [0, 39]

export type CardId = `${CardNumber}-${Suit}`;

export interface CardDef {
  readonly index: CardIndex;
  readonly id: CardId;
  readonly number: CardNumber;
  readonly suit: Suit;
  readonly trucoRank: number; // 1 (lowest: 4) to 14 (highest: 1 of Espada)
  readonly envidoValue: number; // 0 for 10/11/12, otherwise face value 1..7
  readonly shortLabel: string;
  readonly fullName: string;
}

export type Player = 'me' | 'opponent';

export type TrickWinner = Player | 'parda';

export type OpponentProfile = 'honest' | 'bluffer'; // 'honest' = NO MENTIROSO, 'bluffer' = MENTIROSO

export type EnvidoLevel =
  | 'none'
  | 'envido'
  | 'envido_envido'
  | 'real_envido'
  | 'falta_envido';

export type TrucoLevel = 'none' | 'truco' | 'retruco' | 'vale_cuatro';

export type CallStatus = 'none' | 'pending' | 'accepted' | 'rejected';

export interface TrickSlot {
  me: CardIndex | null;
  opponent: CardIndex | null;
}

export interface EnvidoCallState {
  level: EnvidoLevel;
  caller: Player | null;
  status: CallStatus;
  opponentDeclaredPoints: number | null;
  opponentSonBuenas: boolean;
}

export interface TrucoCallState {
  level: TrucoLevel;
  caller: Player | null;
  status: CallStatus;
}

export interface HandState {
  mano: Player;
  myHand: [CardIndex | null, CardIndex | null, CardIndex | null];
  tricks: [TrickSlot, TrickSlot, TrickSlot];
  envido: EnvidoCallState;
  truco: TrucoCallState;
  opponentProfile: OpponentProfile;
}

export interface ScoreHistoryEntry {
  id: string;
  player: Player;
  delta: number;
  reason: string;
  meAfter: number;
  opponentAfter: number;
}

export interface ScoreboardState {
  me: number;
  opponent: number;
  target: 15 | 30;
  meName: string;
  opponentName: string;
  history: ScoreHistoryEntry[];
}

export type AssignmentTarget =
  | { kind: 'myHand'; slotIndex: 0 | 1 | 2 }
  | { kind: 'trick'; trickIndex: 0 | 1 | 2; player: Player };

export interface MoveEquity {
  cardIndex: CardIndex;
  winProb: number;
}

export interface ThreatCard {
  cardIndex: CardIndex;
  probability: number;
}

export interface EnvidoBucket {
  label: string;
  prob: number;
}

export interface CallAdvice {
  action: 'QUIERO' | 'NO_QUIERO' | 'VALUE' | 'NEUTRAL';
  callContext: 'truco' | 'envido' | null;
  breakEvenProb: number | null;
  expectedNetPoints: number | null;
  acceptedPoints: number | null;
  rejectedPoints: number | null;
  summary: string;
}

export interface ProbabilityReport {
  trucoWinProb: number;
  trucoRawWinProb: number;
  trucoHonestWinProb: number;
  trucoBlufferWinProb: number;
  envidoWinProb: number | null;
  envidoRawWinProb: number | null;
  envidoHonestWinProb: number | null;
  envidoBlufferWinProb: number | null;
  myEnvidoScore: number | null;
  handResolvedWinner: Player | null;
  method: 'exact' | 'monte-carlo';
  sampleCount: number;
  bayesianActive: boolean;
  evidenceConflict: boolean;
  moveEquities: MoveEquity[];
  topThreats: ThreatCard[];
  opponentEnvidoBuckets: EnvidoBucket[];
  advice: CallAdvice;
}
