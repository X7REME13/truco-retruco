import { createInitialHandState } from './handState';
import type {
  CallStatus,
  CardIndex,
  EnvidoLevel,
  HandState,
  OpponentProfile,
  Player,
  ScoreHistoryEntry,
  ScoreboardState,
  Suit,
  TrucoLevel,
} from './types';

export const SCOREBOARD_STORAGE_KEY = 'truco-retruco-scoreboard-v1';
export const SESSION_STORAGE_KEY = 'truco-retruco-session-v1';

export type PersistedLayoutPref = 'auto' | 'standard' | 'flex' | 'book';

export interface PersistedUiPrefs {
  layoutPref: PersistedLayoutPref;
  hideCards: boolean | null;
  stealthHud: boolean;
  coverMode: boolean;
  flipPublicPane: boolean;
  selectedSuit: Suit;
}

export interface PersistedSession {
  version: 1;
  handState: HandState;
  handHistory: HandState[];
  uiPrefs: PersistedUiPrefs;
}

export const DEFAULT_UI_PREFS: PersistedUiPrefs = {
  layoutPref: 'auto',
  hideCards: null,
  stealthHud: false,
  coverMode: false,
  flipPublicPane: false,
  selectedSuit: 'espada',
};

export const DEFAULT_SCOREBOARD: ScoreboardState = {
  me: 0,
  opponent: 0,
  target: 30,
  meName: 'Yo',
  opponentName: 'Rival',
  history: [],
};

const VALID_PLAYERS = new Set<Player>(['me', 'opponent']);
const VALID_PROFILES = new Set<OpponentProfile>(['honest', 'bluffer']);
const VALID_ENVIDO_LEVELS = new Set<EnvidoLevel>([
  'none',
  'envido',
  'envido_envido',
  'real_envido',
  'falta_envido',
]);
const VALID_TRUCO_LEVELS = new Set<TrucoLevel>([
  'none',
  'truco',
  'retruco',
  'vale_cuatro',
]);
const VALID_CALL_STATUSES = new Set<CallStatus>([
  'none',
  'pending',
  'accepted',
  'rejected',
]);
const VALID_LAYOUTS = new Set<PersistedLayoutPref>([
  'auto',
  'standard',
  'flex',
  'book',
]);
const VALID_SUITS = new Set<Suit>(['espada', 'basto', 'oro', 'copa']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeCardIndex(raw: unknown): CardIndex | null {
  if (typeof raw !== 'number' || !Number.isInteger(raw)) return null;
  if (raw < 0 || raw > 39) return null;
  return raw;
}

export function sanitizeHandState(raw: unknown): HandState {
  if (!isRecord(raw)) {
    return createInitialHandState('me');
  }

  const mano: Player = VALID_PLAYERS.has(raw.mano as Player)
    ? (raw.mano as Player)
    : 'me';
  const fresh = createInitialHandState(mano);

  fresh.opponentProfile = VALID_PROFILES.has(
    raw.opponentProfile as OpponentProfile
  )
    ? (raw.opponentProfile as OpponentProfile)
    : 'honest';

  // Sanitize myHand (3 unique indices in 0..39)
  const seenMyHand = new Set<CardIndex>();
  if (Array.isArray(raw.myHand)) {
    for (let i = 0; i < 3; i++) {
      const idx = sanitizeCardIndex(raw.myHand[i]);
      if (idx !== null && !seenMyHand.has(idx)) {
        fresh.myHand[i] = idx;
        seenMyHand.add(idx);
      }
    }
  }

  // Sanitize tricks ensuring strict uniqueness across myTable and oppTable
  const seenMyTable = new Set<CardIndex>();
  const seenOppTable = new Set<CardIndex>();

  if (Array.isArray(raw.tricks)) {
    for (let t = 0; t < 3; t++) {
      const rawSlot = raw.tricks[t];
      if (!isRecord(rawSlot)) continue;

      const meCard = sanitizeCardIndex(rawSlot.me);
      if (meCard !== null && !seenMyTable.has(meCard)) {
        fresh.tricks[t]!.me = meCard;
        seenMyTable.add(meCard);
      }

      const oppCard = sanitizeCardIndex(rawSlot.opponent);
      if (
        oppCard !== null &&
        !seenOppTable.has(oppCard) &&
        !seenMyHand.has(oppCard) &&
        !seenMyTable.has(oppCard)
      ) {
        fresh.tricks[t]!.opponent = oppCard;
        seenOppTable.add(oppCard);
      }
    }
  }

  // Sanitize Envido call state
  if (isRecord(raw.envido)) {
    const level = VALID_ENVIDO_LEVELS.has(raw.envido.level as EnvidoLevel)
      ? (raw.envido.level as EnvidoLevel)
      : 'none';
    const caller = VALID_PLAYERS.has(raw.envido.caller as Player)
      ? (raw.envido.caller as Player)
      : null;
    const status = VALID_CALL_STATUSES.has(raw.envido.status as CallStatus)
      ? (raw.envido.status as CallStatus)
      : 'none';
    const declaredRaw = raw.envido.opponentDeclaredPoints;
    const opponentDeclaredPoints =
      typeof declaredRaw === 'number' &&
      Number.isInteger(declaredRaw) &&
      declaredRaw >= 0 &&
      declaredRaw <= 33
        ? declaredRaw
        : null;
    const opponentSonBuenas =
      opponentDeclaredPoints === null &&
      typeof raw.envido.opponentSonBuenas === 'boolean'
        ? raw.envido.opponentSonBuenas
        : false;

    fresh.envido = {
      level,
      caller: level === 'none' ? null : caller,
      status: level === 'none' ? 'none' : status,
      opponentDeclaredPoints,
      opponentSonBuenas,
    };
  }

  // Sanitize Truco call state
  if (isRecord(raw.truco)) {
    const level = VALID_TRUCO_LEVELS.has(raw.truco.level as TrucoLevel)
      ? (raw.truco.level as TrucoLevel)
      : 'none';
    const caller = VALID_PLAYERS.has(raw.truco.caller as Player)
      ? (raw.truco.caller as Player)
      : null;
    const status = VALID_CALL_STATUSES.has(raw.truco.status as CallStatus)
      ? (raw.truco.status as CallStatus)
      : 'none';

    fresh.truco = {
      level,
      caller: level === 'none' ? null : caller,
      status: level === 'none' ? 'none' : status,
    };
  }

  return fresh;
}

export function sanitizeUiPrefs(raw: unknown): PersistedUiPrefs {
  if (!isRecord(raw)) {
    return { ...DEFAULT_UI_PREFS };
  }

  return {
    layoutPref: VALID_LAYOUTS.has(raw.layoutPref as PersistedLayoutPref)
      ? (raw.layoutPref as PersistedLayoutPref)
      : 'auto',
    hideCards: typeof raw.hideCards === 'boolean' ? raw.hideCards : null,
    stealthHud: typeof raw.stealthHud === 'boolean' ? raw.stealthHud : false,
    coverMode: typeof raw.coverMode === 'boolean' ? raw.coverMode : false,
    flipPublicPane:
      typeof raw.flipPublicPane === 'boolean' ? raw.flipPublicPane : false,
    selectedSuit: VALID_SUITS.has(raw.selectedSuit as Suit)
      ? (raw.selectedSuit as Suit)
      : 'espada',
  };
}

export function serializeSession(
  session: Omit<PersistedSession, 'version'>
): string {
  const payload: PersistedSession = {
    version: 1,
    handState: session.handState,
    handHistory: session.handHistory.slice(-15),
    uiPrefs: session.uiPrefs,
  };
  return JSON.stringify(payload);
}

export function deserializeSession(raw: string | null): PersistedSession {
  const fallback: PersistedSession = {
    version: 1,
    handState: createInitialHandState('me'),
    handHistory: [],
    uiPrefs: { ...DEFAULT_UI_PREFS },
  };

  if (!raw) return fallback;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return fallback;

    const handState = sanitizeHandState(parsed.handState);
    const handHistory = Array.isArray(parsed.handHistory)
      ? parsed.handHistory.slice(-15).map((item) => sanitizeHandState(item))
      : [];
    const uiPrefs = sanitizeUiPrefs(parsed.uiPrefs);

    return {
      version: 1,
      handState,
      handHistory,
      uiPrefs,
    };
  } catch {
    return fallback;
  }
}

export function loadPersistedSession(): PersistedSession {
  if (typeof window === 'undefined') {
    return deserializeSession(null);
  }
  try {
    return deserializeSession(window.localStorage.getItem(SESSION_STORAGE_KEY));
  } catch {
    return deserializeSession(null);
  }
}

export function savePersistedSession(
  session: Omit<PersistedSession, 'version'>
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SESSION_STORAGE_KEY,
      serializeSession(session)
    );
  } catch {
    // Ignore storage quota or private-mode access errors cleanly
  }
}

export function sanitizeScoreboard(raw: unknown): ScoreboardState {
  if (!isRecord(raw)) {
    return { ...DEFAULT_SCOREBOARD, history: [] };
  }

  const target: 15 | 30 = raw.target === 15 ? 15 : 30;
  const me =
    typeof raw.me === 'number' && Number.isFinite(raw.me)
      ? Math.max(0, Math.min(target, Math.trunc(raw.me)))
      : 0;
  const opponent =
    typeof raw.opponent === 'number' && Number.isFinite(raw.opponent)
      ? Math.max(0, Math.min(target, Math.trunc(raw.opponent)))
      : 0;

  const meName =
    typeof raw.meName === 'string' && raw.meName.trim().length > 0
      ? raw.meName.slice(0, 16)
      : 'Yo';
  const opponentName =
    typeof raw.opponentName === 'string' && raw.opponentName.trim().length > 0
      ? raw.opponentName.slice(0, 16)
      : 'Rival';

  const history: ScoreHistoryEntry[] = [];
  if (Array.isArray(raw.history)) {
    for (const item of raw.history.slice(-30)) {
      if (!isRecord(item)) continue;
      if (!VALID_PLAYERS.has(item.player as Player)) continue;
      if (typeof item.delta !== 'number' || !Number.isFinite(item.delta)) continue;
      history.push({
        id: typeof item.id === 'string' ? item.id : String(history.length),
        player: item.player as Player,
        delta: Math.trunc(item.delta),
        reason: typeof item.reason === 'string' ? item.reason : '',
        meAfter:
          typeof item.meAfter === 'number' && Number.isFinite(item.meAfter)
            ? Math.max(0, Math.min(target, Math.trunc(item.meAfter)))
            : me,
        opponentAfter:
          typeof item.opponentAfter === 'number' &&
          Number.isFinite(item.opponentAfter)
            ? Math.max(0, Math.min(target, Math.trunc(item.opponentAfter)))
            : opponent,
      });
    }
  }

  return { me, opponent, target, meName, opponentName, history };
}

export function loadPersistedScoreboard(): ScoreboardState {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_SCOREBOARD, history: [] };
  }
  try {
    const raw = window.localStorage.getItem(SCOREBOARD_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SCOREBOARD, history: [] };
    return sanitizeScoreboard(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SCOREBOARD, history: [] };
  }
}

export function savePersistedScoreboard(scoreboard: ScoreboardState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SCOREBOARD_STORAGE_KEY,
      JSON.stringify(scoreboard)
    );
  } catch {
    // Ignore storage quota or private-mode access errors cleanly
  }
}
