import { cleanNickname, parseClientMessage } from './protocol.ts';
import { effectiveAnswerTime, pointsForAnswer } from './scoring.ts';
import { randomId } from '../lib/random.ts';
import type {
  AnswerResult,
  ClientMessage,
  GamePhase,
  HostMessage,
  PlayerView,
  PublicPlayer,
  Question,
  QuizDraft,
  QuizImage,
  Standing,
} from './types.ts';

export const COUNTDOWN_MS = 3000;
/** Answers sent right at the buzzer still count if they arrive within this window. */
export const ANSWER_GRACE_MS = 500;
export const PING_INTERVAL_MS = 2000;
/** Latency compensation never exceeds this, so a faked slow ping can't buy much. */
export const MAX_RTT_COMPENSATION_MS = 1000;
export const MAX_PLAYERS = 100;
export const LEADERBOARD_SIZE = 5;
export const DEFAULT_AVATAR = '🙂';

/** How the engine talks to connected devices; implemented by a transport. */
export interface HostNetwork {
  send(connId: string, message: HostMessage): void;
  disconnect(connId: string): void;
}

interface PlayerRecord {
  id: string;
  sessionId: string;
  connId: string | null;
  nickname: string;
  avatar: string;
  score: number;
  streak: number;
  connected: boolean;
  rttMs: number | null;
  lastResult: AnswerResult | null;
}

interface AnswerRecord {
  answerIndex: number;
  timeMs: number;
  correct: boolean;
  points: number;
}

export interface RevealInfo {
  correctIndex: number;
  /** How many players picked each answer. */
  stats: number[];
  correctCount: number;
  fastest: { nickname: string; avatar: string; timeMs: number } | null;
}

export interface HostSnapshot {
  phase: GamePhase;
  quizTitle: string;
  questionIndex: number;
  totalQuestions: number;
  players: PublicPlayer[];
  countdownEndsAt: number | null;
  question: { text: string; answers: string[]; timeLimit: number; endsAt: number; image: QuizImage | null } | null;
  answeredIds: string[];
  reveal: RevealInfo | null;
  standings: Standing[];
  endedReason: string | null;
}

export type ActionResult = { ok: true } | { ok: false; error: string };

/**
 * The authoritative game state machine. It runs in the host's browser:
 *
 *   lobby → countdown → question → reveal → leaderboard → countdown → … → podium
 *
 * Players send `ClientMessage`s; after every change each player is sent the
 * `PlayerView` for their device. Scoring happens the moment an answer arrives,
 * using latency-compensated timing.
 */
export class GameHost {
  private readonly quiz: QuizDraft;
  private readonly network: HostNetwork;

  private phase: GamePhase = 'lobby';
  private readonly players = new Map<string, PlayerRecord>();
  private readonly connToPlayer = new Map<string, string>();
  private answers = new Map<string, AnswerRecord>();
  private questionIndex = -1;
  private questionStartedAt = 0;
  private countdownEndsAt: number | null = null;
  private reveal: RevealInfo | null = null;
  private endedReason: string | null = null;
  private previousRanks = new Map<string, number>();

  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly pingTimer: ReturnType<typeof setInterval>;
  private readonly recentPings: number[] = [];

  private readonly listeners = new Set<() => void>();
  private snapshot: HostSnapshot;

  constructor(quiz: QuizDraft, network: HostNetwork) {
    if (quiz.questions.length === 0) throw new Error('Quiz has no questions');
    this.quiz = quiz;
    this.network = network;
    this.snapshot = this.buildSnapshot();
    this.pingTimer = setInterval(() => this.pingAll(), PING_INTERVAL_MS);
  }

  // ---------- Subscriptions (useSyncExternalStore-compatible) ----------

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): HostSnapshot => this.snapshot;

  // ---------- Network events ----------

  handleMessage(connId: string, raw: unknown): void {
    const message = parseClientMessage(raw);
    if (!message) return;
    if (message.type === 'join') {
      this.handleJoin(connId, message);
      return;
    }
    const player = this.playerForConn(connId);
    if (!player) return;
    if (message.type === 'answer') this.handleAnswer(player, message);
    else this.handlePong(player, message.sentAt);
  }

  handleDisconnect(connId: string): void {
    const playerId = this.connToPlayer.get(connId);
    this.connToPlayer.delete(connId);
    const player = playerId ? this.players.get(playerId) : undefined;
    if (!player || player.connId !== connId) return;

    if (this.phase === 'lobby') {
      this.players.delete(player.id);
    } else {
      player.connected = false;
      player.connId = null;
    }

    if (this.phase === 'question' && this.everyoneAnswered()) {
      this.revealAnswers();
      return;
    }
    this.syncAll();
  }

  // ---------- Host actions ----------

  start(): ActionResult {
    if (this.phase !== 'lobby') return { ok: false, error: 'The game has already started.' };
    if (this.connectedPlayers().length === 0) return { ok: false, error: 'No players have joined yet.' };
    this.beginCountdown(0);
    return { ok: true };
  }

  /** Advance from reveal → leaderboard/podium, or leaderboard → next question. */
  next(): ActionResult {
    if (this.phase === 'reveal') {
      if (this.questionIndex >= this.quiz.questions.length - 1) {
        this.phase = 'podium';
        this.clearTimer();
      } else {
        this.phase = 'leaderboard';
      }
      this.syncAll();
      return { ok: true };
    }
    if (this.phase === 'leaderboard') {
      this.beginCountdown(this.questionIndex + 1);
      return { ok: true };
    }
    return { ok: false, error: 'Nothing to advance to right now.' };
  }

  /** Close the current question early. */
  skip(): ActionResult {
    if (this.phase !== 'question') return { ok: false, error: 'No question in progress.' };
    this.revealAnswers();
    return { ok: true };
  }

  /** From the podium, go back to the lobby with the same players and fresh scores. */
  restart(): ActionResult {
    if (this.phase !== 'podium') return { ok: false, error: 'The game is not finished yet.' };
    for (const player of [...this.players.values()]) {
      if (!player.connected) {
        this.players.delete(player.id);
        continue;
      }
      player.score = 0;
      player.streak = 0;
      player.lastResult = null;
    }
    this.phase = 'lobby';
    this.questionIndex = -1;
    this.answers = new Map();
    this.reveal = null;
    this.previousRanks = new Map();
    this.syncAll();
    return { ok: true };
  }

  kick(playerId: string): void {
    const player = this.players.get(playerId);
    if (!player) return;
    this.players.delete(playerId);
    this.answers.delete(playerId);
    if (player.connId) {
      this.network.send(player.connId, { type: 'view', view: { phase: 'ended', reason: 'You were removed from the game by the host.' } });
      this.connToPlayer.delete(player.connId);
      this.network.disconnect(player.connId);
    }
    if (this.phase === 'question' && this.everyoneAnswered()) {
      this.revealAnswers();
      return;
    }
    this.syncAll();
  }

  end(reason = 'The host ended the game.'): void {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    this.endedReason = reason;
    this.clearTimer();
    this.syncAll();
  }

  dispose(): void {
    this.clearTimer();
    clearInterval(this.pingTimer);
    this.listeners.clear();
  }

  // ---------- Message handlers ----------

  private handleJoin(connId: string, message: Extract<ClientMessage, { type: 'join' }>): void {
    const reject = (error: string) => this.network.send(connId, { type: 'rejected', error });

    if (this.connToPlayer.has(connId)) return;

    // Same device coming back (dropped Wi-Fi, page reload): restore its player.
    const returning = [...this.players.values()].find((p) => p.sessionId === message.sessionId);
    if (returning) {
      if (this.phase === 'ended') return reject('This game has ended.');
      if (returning.connId && returning.connId !== connId) {
        this.connToPlayer.delete(returning.connId);
        this.network.disconnect(returning.connId);
      }
      returning.connId = connId;
      returning.connected = true;
      this.connToPlayer.set(connId, returning.id);
      this.welcome(returning);
      this.syncAll();
      return;
    }

    if (this.phase === 'ended' || this.phase === 'podium') return reject('This game is already over.');
    const nickname = cleanNickname(message.nickname);
    if (!nickname) return reject('Pick a nickname first!');
    const taken = [...this.players.values()].some((p) => p.nickname.toLowerCase() === nickname.toLowerCase());
    if (taken) return reject('That nickname is taken — try another one.');
    if (this.players.size >= MAX_PLAYERS) return reject('This game is full.');

    const avatar = [...message.avatar.trim()].slice(0, 4).join('') || DEFAULT_AVATAR;
    const player: PlayerRecord = {
      id: randomId(),
      sessionId: message.sessionId,
      connId,
      nickname,
      avatar,
      score: 0,
      streak: 0,
      connected: true,
      rttMs: null,
      lastResult: null,
    };
    this.players.set(player.id, player);
    this.connToPlayer.set(connId, player.id);
    this.welcome(player);
    this.syncAll();
  }

  private handleAnswer(player: PlayerRecord, message: Extract<ClientMessage, { type: 'answer' }>): void {
    if (this.phase !== 'question' || message.questionIndex !== this.questionIndex) return;
    if (this.answers.has(player.id)) return;
    const question = this.currentQuestion();
    if (message.answerIndex >= question.answers.length) return;

    const timeLimitMs = question.timeLimit * 1000;
    const hostElapsedMs = Date.now() - this.questionStartedAt;
    if (hostElapsedMs > timeLimitMs + ANSWER_GRACE_MS) return;

    const timeMs = effectiveAnswerTime({
      hostElapsedMs,
      clientElapsedMs: message.elapsedMs,
      rttMs: Math.min(player.rttMs ?? 0, MAX_RTT_COMPENSATION_MS),
      timeLimitMs,
    });
    const correct = message.answerIndex === question.correctIndex;
    const points = pointsForAnswer(correct, timeMs, timeLimitMs, correct ? player.streak + 1 : 0);
    this.answers.set(player.id, { answerIndex: message.answerIndex, timeMs, correct, points });

    if (this.everyoneAnswered()) {
      this.revealAnswers();
      return;
    }
    this.syncPlayer(player);
    this.emit();
  }

  private handlePong(player: PlayerRecord, sentAt: number): void {
    // Only accept echoes of pings we actually sent.
    if (!this.recentPings.includes(sentAt)) return;
    const sample = Math.min(Math.max(Date.now() - sentAt, 0), 5000);
    player.rttMs = player.rttMs === null ? sample : Math.round(player.rttMs * 0.7 + sample * 0.3);
  }

  // ---------- State transitions ----------

  private beginCountdown(index: number): void {
    this.clearTimer();
    this.phase = 'countdown';
    this.questionIndex = index;
    this.answers = new Map();
    this.reveal = null;
    this.countdownEndsAt = Date.now() + COUNTDOWN_MS;
    this.syncAll();
    this.timer = setTimeout(() => this.openQuestion(), COUNTDOWN_MS);
  }

  private openQuestion(): void {
    this.phase = 'question';
    this.countdownEndsAt = null;
    this.questionStartedAt = Date.now();
    this.syncAll();
    const question = this.currentQuestion();
    this.timer = setTimeout(() => this.revealAnswers(), question.timeLimit * 1000 + ANSWER_GRACE_MS);
  }

  private revealAnswers(): void {
    if (this.phase !== 'question') return;
    this.clearTimer();
    const question = this.currentQuestion();

    // Rank movement only means something once there has been a scored question.
    this.previousRanks = this.questionIndex === 0 ? new Map() : new Map(this.computeStandings().map((s) => [s.id, s.rank]));
    for (const player of this.players.values()) {
      const answer = this.answers.get(player.id);
      if (answer?.correct) {
        player.streak += 1;
        player.score += answer.points;
      } else {
        player.streak = 0;
      }
    }

    const standings = this.computeStandings();
    for (const player of this.players.values()) {
      player.lastResult = this.buildResult(player, standings);
    }

    const stats = question.answers.map(() => 0);
    let fastest: RevealInfo['fastest'] = null;
    let correctCount = 0;
    for (const [playerId, answer] of this.answers) {
      stats[answer.answerIndex] = (stats[answer.answerIndex] ?? 0) + 1;
      const player = this.players.get(playerId);
      if (!answer.correct || !player) continue;
      correctCount += 1;
      if (!fastest || answer.timeMs < fastest.timeMs)
        fastest = { nickname: player.nickname, avatar: player.avatar, timeMs: answer.timeMs };
    }
    this.reveal = { correctIndex: question.correctIndex, stats, correctCount, fastest };
    this.phase = 'reveal';
    this.syncAll();
  }

  // ---------- Derived data ----------

  private currentQuestion(): Question {
    const question = this.quiz.questions[this.questionIndex];
    if (!question) throw new Error(`No question at index ${this.questionIndex}`);
    return question;
  }

  private playerForConn(connId: string): PlayerRecord | undefined {
    const id = this.connToPlayer.get(connId);
    return id ? this.players.get(id) : undefined;
  }

  private connectedPlayers(): PlayerRecord[] {
    return [...this.players.values()].filter((p) => p.connected);
  }

  private everyoneAnswered(): boolean {
    const connected = this.connectedPlayers();
    return connected.length > 0 && connected.every((p) => this.answers.has(p.id));
  }

  private publicPlayers(): PublicPlayer[] {
    return [...this.players.values()].map(({ id, nickname, avatar, connected }) => ({ id, nickname, avatar, connected }));
  }

  /** Competition ranking ("1, 1, 3"): equal scores share a rank. */
  private computeStandings(): Standing[] {
    const sorted = [...this.players.values()].sort(
      (a, b) => b.score - a.score || a.nickname.localeCompare(b.nickname),
    );
    let rank = 0;
    let lastScore: number | null = null;
    return sorted.map((p, i) => {
      if (p.score !== lastScore) {
        rank = i + 1;
        lastScore = p.score;
      }
      return {
        rank,
        previousRank: this.previousRanks.get(p.id) ?? null,
        id: p.id,
        nickname: p.nickname,
        avatar: p.avatar,
        score: p.score,
        streak: p.streak,
      };
    });
  }

  private buildResult(player: PlayerRecord, standings: Standing[]): AnswerResult {
    const answer = this.answers.get(player.id);
    const position = standings.findIndex((s) => s.id === player.id);
    const me = standings[position];
    const ahead = position > 0 ? standings.slice(0, position).reverse().find((s) => s.score > player.score) : undefined;
    return {
      answered: Boolean(answer),
      correct: answer?.correct ?? false,
      pointsEarned: answer?.correct ? answer.points : 0,
      timeMs: answer?.timeMs ?? null,
      streak: player.streak,
      score: player.score,
      rank: me?.rank ?? standings.length,
      totalPlayers: standings.length,
      behind: ahead ? { nickname: ahead.nickname, points: ahead.score - player.score } : null,
    };
  }

  private viewFor(player: PlayerRecord): PlayerView {
    const total = this.quiz.questions.length;
    const index = this.questionIndex;
    switch (this.phase) {
      case 'lobby':
        return { phase: 'lobby', players: this.publicPlayers() };
      case 'countdown':
        return { phase: 'countdown', index, total, remainingMs: Math.max(0, (this.countdownEndsAt ?? 0) - Date.now()) };
      case 'question': {
        const question = this.currentQuestion();
        const answeredIndex = this.answers.get(player.id)?.answerIndex ?? null;
        return {
          phase: 'question',
          index,
          total,
          text: question.text,
          answers: question.answers,
          timeLimit: question.timeLimit,
          image: answeredIndex === null ? (question.image ?? null) : null,
          remainingMs: Math.max(0, this.questionStartedAt + question.timeLimit * 1000 - Date.now()),
          answeredIndex,
        };
      }
      case 'reveal': {
        const question = this.currentQuestion();
        return {
          phase: 'result',
          index,
          total,
          correctIndex: question.correctIndex,
          answers: question.answers,
          answeredIndex: this.answers.get(player.id)?.answerIndex ?? null,
          result: player.lastResult ?? this.buildResult(player, this.computeStandings()),
        };
      }
      case 'leaderboard': {
        const standings = this.computeStandings();
        return {
          phase: 'leaderboard',
          index,
          total,
          top: standings.slice(0, LEADERBOARD_SIZE),
          me: standings.find((s) => s.id === player.id) ?? null,
        };
      }
      case 'podium': {
        const standings = this.computeStandings();
        return {
          phase: 'podium',
          podium: standings.slice(0, 3),
          me: standings.find((s) => s.id === player.id) ?? null,
          totalPlayers: standings.length,
        };
      }
      case 'ended':
        return { phase: 'ended', reason: this.endedReason ?? 'The game has ended.' };
    }
  }

  private buildSnapshot(): HostSnapshot {
    const question = this.questionIndex >= 0 ? this.quiz.questions[this.questionIndex] : undefined;
    const showQuestion = question && (this.phase === 'question' || this.phase === 'reveal');
    return {
      phase: this.phase,
      quizTitle: this.quiz.title,
      questionIndex: this.questionIndex,
      totalQuestions: this.quiz.questions.length,
      players: this.publicPlayers(),
      countdownEndsAt: this.countdownEndsAt,
      question: showQuestion
        ? {
            text: question.text,
            answers: question.answers,
            timeLimit: question.timeLimit,
            endsAt: this.questionStartedAt + question.timeLimit * 1000,
            image: question.image ?? null,
          }
        : null,
      answeredIds: [...this.answers.keys()],
      reveal: this.reveal,
      standings: this.computeStandings(),
      endedReason: this.endedReason,
    };
  }

  // ---------- Output ----------

  private welcome(player: PlayerRecord): void {
    if (!player.connId) return;
    this.network.send(player.connId, {
      type: 'welcome',
      playerId: player.id,
      nickname: player.nickname,
      avatar: player.avatar,
      quizTitle: this.quiz.title,
      questionCount: this.quiz.questions.length,
    });
  }

  private syncPlayer(player: PlayerRecord): void {
    if (player.connId) this.network.send(player.connId, { type: 'view', view: this.viewFor(player) });
  }

  private syncAll(): void {
    for (const player of this.players.values()) this.syncPlayer(player);
    this.emit();
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of this.listeners) listener();
  }

  private pingAll(): void {
    const sentAt = Date.now();
    this.recentPings.push(sentAt);
    if (this.recentPings.length > 5) this.recentPings.shift();
    for (const player of this.players.values()) {
      if (player.connId) this.network.send(player.connId, { type: 'ping', sentAt });
    }
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
