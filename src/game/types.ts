// Shared domain + protocol types. The host's browser is the authoritative game
// server; players only ever receive the `PlayerView` the host computes for them.

/** Who made an image and under which licence (for images found online). */
export interface ImageCredit {
  author: string;
  license: string;
  /** Where it came from, e.g. "Openverse" or "Wikimedia Commons". */
  provider: string;
  /** https link to the image's page, or '' if unknown. */
  sourceUrl: string;
}

export interface QuizImage {
  /** A compressed `data:image/…` URL, or an https URL if the image couldn't be downloaded. */
  src: string;
  alt: string;
  credit: ImageCredit | null;
}

export interface Question {
  text: string;
  answers: string[];
  correctIndex: number;
  /** Seconds players have to answer. */
  timeLimit: number;
  image?: QuizImage;
}

export interface QuizDraft {
  title: string;
  emoji: string;
  questions: Question[];
}

export interface Quiz extends QuizDraft {
  id: string;
}

export interface QuizSummary {
  id: string;
  title: string;
  emoji: string;
  questionCount: number;
}

export interface PublicPlayer {
  id: string;
  nickname: string;
  avatar: string;
  connected: boolean;
}

export interface Standing {
  rank: number;
  /** Rank before the latest question was scored, or null before the first one. */
  previousRank: number | null;
  id: string;
  nickname: string;
  avatar: string;
  score: number;
  streak: number;
}

export interface AnswerResult {
  answered: boolean;
  correct: boolean;
  pointsEarned: number;
  /** Effective answer time used for scoring, in ms (null if not answered). */
  timeMs: number | null;
  streak: number;
  score: number;
  rank: number;
  totalPlayers: number;
  /** The player directly ahead, if any — "You're 120 pts behind Fox". */
  behind: { nickname: string; points: number } | null;
}

export type GamePhase = 'lobby' | 'countdown' | 'question' | 'reveal' | 'leaderboard' | 'podium' | 'ended';

// ---------- What a player's device renders ----------

export type PlayerView =
  | { phase: 'lobby'; players: PublicPlayer[] }
  | { phase: 'countdown'; index: number; total: number; remainingMs: number }
  | {
      phase: 'question';
      index: number;
      total: number;
      text: string;
      answers: string[];
      timeLimit: number;
      /** Omitted once the player has answered, to keep messages small. */
      image: QuizImage | null;
      /** Time left when the host sent this view. */
      remainingMs: number;
      answeredIndex: number | null;
    }
  | {
      phase: 'result';
      index: number;
      total: number;
      correctIndex: number;
      answers: string[];
      answeredIndex: number | null;
      result: AnswerResult;
    }
  | { phase: 'leaderboard'; index: number; total: number; top: Standing[]; me: Standing | null }
  | { phase: 'podium'; podium: Standing[]; me: Standing | null; totalPlayers: number }
  | { phase: 'ended'; reason: string };

// ---------- Wire protocol ----------

/** Player → host. */
export type ClientMessage =
  | { type: 'join'; nickname: string; avatar: string; sessionId: string }
  | { type: 'answer'; questionIndex: number; answerIndex: number; elapsedMs: number }
  | { type: 'pong'; sentAt: number };

export interface Welcome {
  playerId: string;
  nickname: string;
  avatar: string;
  quizTitle: string;
  questionCount: number;
}

/** Host → player. */
export type HostMessage =
  | ({ type: 'welcome' } & Welcome)
  | { type: 'rejected'; error: string }
  | { type: 'view'; view: PlayerView }
  | { type: 'ping'; sentAt: number };
