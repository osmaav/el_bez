import type {
  UserStatistics,
  SectionStats,
  SessionStats,
  QuestionAttempt,
  DailyActivity,
  SectionType,
} from '@/types';
import { db, isFirebaseReady } from '@/lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
const USER_STATES_COLLECTION = 'user_states';
let cloudUserId: string | null = null;

const STORAGE_KEY = 'elbez_user_statistics';
const SESSIONS_STORAGE_KEY = 'elbez_sessions';
export const STATS_UPDATED_EVENT = 'elbez:stats-updated';

/** Привязка пользователя для облачного сохранения статистики */
export function bindStatisticsUser(userId?: string | null): void {
  cloudUserId = userId ?? null;
}

async function persistStatisticsCloud(stats: UserStatistics | null): Promise<void> {
  if (!cloudUserId || !isFirebaseReady()) return;
  try {
    await setDoc(
      doc(db, USER_STATES_COLLECTION, cloudUserId),
      { statistics: stats, updatedAt: Date.now() },
      { merge: true }
    );
  } catch (error) {
    console.error('📊 [StatisticsService] Ошибка облачного сохранения:', error);
  }
}

/** Гидратация из Firestore, если локально пусто или облако свежее */
export async function hydrateStatisticsFromCloud(userId?: string | null): Promise<UserStatistics | null> {
  const uid = userId ?? cloudUserId;
  if (!uid || !isFirebaseReady()) return null;
  try {
    const snap = await getDoc(doc(db, USER_STATES_COLLECTION, uid));
    const cloud = snap.exists() ? (snap.data().statistics as UserStatistics | undefined) : undefined;
    if (!cloud) return null;
    const local = statisticsService.load();
    if (!local || (cloud.updatedAt ?? 0) > (local.updatedAt ?? 0)) {
      statisticsService.save(cloud);
      return cloud;
    }
    return local;
  } catch (error) {
    console.error('📊 [StatisticsService] Ошибка облачной загрузки:', error);
    return null;
  }
}

/** Алиасы исторических ключей разделов: старое имя -> актуальное */
const SECTION_KEY_ALIASES: Record<string, string> = {
  '1498_9': '1498-9',
  '1498.9': '1498-9',
  // дополняйте факт-переименованиями разделов
};

/** Нормализация ключа раздела к виду '1498-6' */
export function normalizeSectionKey(key: string): string {
  const raw = key.trim().toLowerCase();
  if (SECTION_KEY_ALIASES[raw]) return SECTION_KEY_ALIASES[raw];
  return raw
    .replace(/^eb-/, '')
    .replace(/[._]/g, '-')
    .replace(/-+/g, '-');
}

function notifyStatsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(STATS_UPDATED_EVENT, { detail: { at: Date.now() } }));
  }
}

function mergeSectionStats(target: SectionStats, source: SectionStats): SectionStats {
  return {
    ...target,
    totalAttempts: target.totalAttempts + source.totalAttempts,
    correctAnswers: target.correctAnswers + source.correctAnswers,
    incorrectAnswers: target.incorrectAnswers + source.incorrectAnswers,
    totalTimeSpent: target.totalTimeSpent + source.totalTimeSpent,
    accuracy: Math.round(
      (target.correctAnswers + source.correctAnswers) /
      Math.max(1, target.correctAnswers + source.correctAnswers +
        target.incorrectAnswers + source.incorrectAnswers) * 100
    ),
    bestScore: Math.max(target.bestScore ?? 0, source.bestScore ?? 0) || undefined,
    lastAttempt: Math.max(target.lastAttempt ?? 0, source.lastAttempt ?? 0) || undefined,
    weakTopics: Array.from(new Set([...(target.weakTopics || []), ...(source.weakTopics || [])])),
  };
}

/** Одноразовая миграция осиротевших/дублирующих ключей разделов */
function migrateStats(stats: UserStatistics): { stats: UserStatistics; changed: boolean } {
  let changed = false;

  const normalizedSections: Record<string, SectionStats> = {};
  Object.entries(stats.sections || {}).forEach(([key, value]) => {
    if (!value) return;
    const norm = normalizeSectionKey(key);
    if (norm !== key) changed = true;
    const withSection = { ...value, section: norm as SectionType };
    if (normalizedSections[norm]) {
      normalizedSections[norm] = mergeSectionStats(normalizedSections[norm], withSection);
      changed = true;
    } else {
      normalizedSections[norm] = withSection;
    }
  });
  stats.sections = normalizedSections as UserStatistics['sections'];

  stats.sessions.forEach(session => {
    const norm = normalizeSectionKey(session.section);
    if (norm !== session.section) {
      session.section = norm as SectionType;
      session.questions.forEach(q => {
        q.section = norm as SectionType;
      });
      changed = true;
    }
  });

  return { stats, changed };
}

/** Максимальный межответный интервал, считаемый «активным» временем */
const ACTIVE_GAP_MS = 5 * 60 * 1000;
/** Базовое время первого ответа в интервале, сек */
const FIRST_ANSWER_BASE_SECONDS = 30;

export const statisticsService = {
  initialize(userId: string): UserStatistics {
    const now = Date.now();
    const stats: UserStatistics = {
      userId,
      sections: {} as Record<SectionType, SectionStats | undefined>,
      sessions: [],
      totalSessions: 0,
      totalQuestionsAnswered: 0,
      totalCorrectAnswers: 0,
      overallAccuracy: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.save(stats);
    return stats;
  },

  load(userId?: string): UserStatistics | null {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return null;

      let stats: UserStatistics = JSON.parse(stored);

      if (userId && stats.userId !== userId) {
        return this.initialize(userId);
      }

      // Миграция осиротевших ключей — один раз, результат сохраняется
      const migrated = migrateStats(stats);
      if (migrated.changed) {
        this.save(migrated.stats);
      }
      stats = migrated.stats;

      return stats;
    } catch (error) {
      console.error('📊 [StatisticsService] Error loading statistics:', error);
      return null;
    }
  },

  save(stats: UserStatistics): void {
    try {
      stats.updatedAt = Date.now();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch (error) {
      console.error('📊 [StatisticsService] Error saving statistics:', error);
    }
  },

  recordSession(session: SessionStats): void {
    const stats = this.load() || this.initialize('anonymous');

    stats.sessions.push(session);
    stats.totalSessions++;

    stats.totalQuestionsAnswered += session.totalQuestions;
    stats.totalCorrectAnswers += session.correctAnswers;
    stats.overallAccuracy = Math.round(
      (stats.totalCorrectAnswers / stats.totalQuestionsAnswered) * 100
    );

    const sectionStats = stats.sections[session.section] || this.createSectionStats(session.section);
    sectionStats.totalAttempts++;
    sectionStats.correctAnswers += session.correctAnswers;
    sectionStats.incorrectAnswers += session.incorrectAnswers;
    sectionStats.accuracy = Math.round(
      (sectionStats.correctAnswers / (sectionStats.correctAnswers + sectionStats.incorrectAnswers)) * 100
    );
    // Чистое время ответов; fallback для старых сессий без activeSeconds
    const sessionDuration = session.activeSeconds ?? Math.round((session.endTime - session.startTime) / 1000);
    sectionStats.totalTimeSpent += sessionDuration;
    sectionStats.lastAttempt = session.endTime;

    sectionStats.weakTopics = this.calculateWeakTopics(
      stats.sessions.filter(s => s.section === session.section),
      session.section
    );

    const sessionAccuracy = session.accuracy;
    if (!sectionStats.bestScore || sessionAccuracy > sectionStats.bestScore) {
      sectionStats.bestScore = sessionAccuracy;
    }

    stats.sections[session.section] = sectionStats;

    this.save(stats);
    void persistStatisticsCloud(stats);
    notifyStatsUpdated();
  },

  createSectionStats(section: SectionType): SectionStats {
    return {
      section,
      totalAttempts: 0,
      correctAnswers: 0,
      incorrectAnswers: 0,
      accuracy: 0,
      totalTimeSpent: 0,
      weakTopics: [],
    };
  },

  calculateWeakTopics(sessions: SessionStats[], section: SectionType): number[] {
    const ticketStats: Record<number, { correct: number; total: number }> = {};

    sessions.forEach(session => {
      if (session.section !== section) return;
      session.questions.forEach(q => {
        if (!ticketStats[q.ticket]) {
          ticketStats[q.ticket] = { correct: 0, total: 0 };
        }
        ticketStats[q.ticket].total++;
        if (q.isCorrect) {
          ticketStats[q.ticket].correct++;
        }
      });
    });

    const weakTopics: number[] = [];
    Object.entries(ticketStats).forEach(([ticketId, stats]) => {
      const accuracy = (stats.correct / stats.total) * 100;
      if (accuracy < 70 && stats.total >= 3) {
        weakTopics.push(Number(ticketId));
      }
    });

    return weakTopics.sort((a, b) => a - b);
  },

  getQuestionStats(section?: SectionType) {
    const stats = this.load();
    if (!stats) return [];

    const sessions = section
      ? stats.sessions.filter(s => s.section === section)
      : stats.sessions;

    const questionMap: Record<number, {
      questionId: number;
      ticket: number;
      section: SectionType;
      totalAttempts: number;
      correctAnswers: number;
    }> = {};

    sessions.forEach(session => {
      session.questions.forEach(q => {
        if (!questionMap[q.questionId]) {
          questionMap[q.questionId] = {
            questionId: q.questionId,
            ticket: q.ticket,
            section: q.section,
            totalAttempts: 0,
            correctAnswers: 0,
          };
        }
        questionMap[q.questionId].totalAttempts++;
        if (q.isCorrect) {
          questionMap[q.questionId].correctAnswers++;
        }
      });
    });

    return Object.values(questionMap).map(q => {
      const accuracy = Math.round((q.correctAnswers / q.totalAttempts) * 100);
      return {
        ...q,
        accuracy,
        isKnown: accuracy === 100,
        isWeak: accuracy < 70,
      };
    }).sort((a, b) => a.accuracy - b.accuracy);
  },

  getWeakTopicsStats(section?: SectionType) {
    const stats = this.load();
    if (!stats) return [];

    const sessions = section
      ? stats.sessions.filter(s => s.section === section)
      : stats.sessions;

    const ticketMap: Record<number, {
      ticket: number;
      accuracy: number;
      attempts: number;
      correctAnswers: number;
      totalAnswers: number;
      section: SectionType;
    }> = {};

    sessions.forEach(session => {
      session.questions.forEach(q => {
        if (!ticketMap[q.ticket]) {
          ticketMap[q.ticket] = {
            ticket: q.ticket,
            accuracy: 0,
            attempts: 0,
            correctAnswers: 0,
            totalAnswers: 0,
            section: q.section,
          };
        }
        ticketMap[q.ticket].totalAnswers++;
        ticketMap[q.ticket].attempts++;
        if (q.isCorrect) {
          ticketMap[q.ticket].correctAnswers++;
        }
      });
    });

    return Object.entries(ticketMap)
      .map(([id, t]) => ({ ...t, ticket: Number(id) }))
      .filter(t => {
        const accuracy = (t.correctAnswers / t.totalAnswers) * 100;
        return accuracy < 70 && t.attempts >= 3;
      })
      .map(t => ({
        ...t,
        accuracy: Math.round((t.correctAnswers / t.totalAnswers) * 100),
      }))
      .sort((a, b) => a.accuracy - b.accuracy);
  },

  getSectionStats(section: SectionType): SectionStats | undefined {
    const stats = this.load();
    return stats?.sections[section];
  },

  /** Все разделы с их статистикой (для списка «Прогресс по разделам») */
  getAllSectionStats(): Array<{ key: string; stats: SectionStats }> {
    const stats = this.load();
    if (!stats) return [];
    return Object.entries(stats.sections || {})
      .filter(([, value]) => !!value)
      .map(([key, value]) => ({ key, stats: value as SectionStats }))
      .sort((a, b) => (b.stats.lastAttempt ?? 0) - (a.stats.lastAttempt ?? 0));
  },

  getSessions(limit: number = 10): SessionStats[] {
    const stats = this.load();
    if (!stats) return [];
    return [...stats.sessions]
      .sort((a, b) => b.startTime - a.startTime)
      .slice(0, limit);
  },

  /** Поточечная серия точности по последним сессиям (график прогресса) */
  getSessionSeries(limit: number = 30): Array<{
    label: string;
    date: string;
    accuracy: number;
    totalQuestions: number;
    mode: string;
  }> {
    const stats = this.load();
    if (!stats) return [];

    const ascending = [...stats.sessions].sort((a, b) => a.startTime - b.startTime);
    const offset = Math.max(0, ascending.length - limit);

    return ascending.slice(offset).map((session, idx) => ({
      label: `#${offset + idx + 1}`,
      date: new Date(session.startTime).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }),
      accuracy: session.accuracy,
      totalQuestions: session.totalQuestions,
      mode: session.mode,
    }));
  },

  getDailyActivity(days: number = 30): DailyActivity[] {
    const stats = this.load();
    if (!stats) return [];

    const activityMap: Record<string, DailyActivity> = {};
    const now = new Date();

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      activityMap[dateStr] = {
        date: dateStr,
        questionsAnswered: 0,
        correctAnswers: 0,
        sessionsCompleted: 0,
      };
    }

    const cutoffDate = now.getTime() - (days * 24 * 60 * 60 * 1000);
    stats.sessions.forEach(session => {
      if (session.startTime < cutoffDate) return;
      const dateStr = new Date(session.startTime).toISOString().split('T')[0];
      if (activityMap[dateStr]) {
        activityMap[dateStr].questionsAnswered += session.totalQuestions;
        activityMap[dateStr].correctAnswers += session.correctAnswers;
        activityMap[dateStr].sessionsCompleted++;
      }
    });

    return Object.values(activityMap).sort((a, b) => a.date.localeCompare(b.date));
  },

  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(SESSIONS_STORAGE_KEY);
    void persistStatisticsCloud(null);
    notifyStatsUpdated();
  },

  export(): string {
    const stats = this.load();
    if (!stats) return '{}';
    return JSON.stringify(stats, null, 2);
  },
};

/**
 * Хук-трекер сессии с учётом чистого времени ответов
 */
export class SessionTracker {
  private session: SessionStats | null = null;
  private startTime: number = 0;
  private questions: QuestionAttempt[] = [];
  private section: SectionType;
  private lastActivityAt: number = 0;
  private activeMs: number = 0;

  constructor(section: SectionType, mode: 'learning' | 'trainer' | 'exam') {
    this.section = section;
    this.startTime = Date.now();
    this.session = {
      sessionId: crypto.randomUUID(),
      section,
      mode,
      startTime: this.startTime,
      endTime: 0,
      totalQuestions: 0,
      correctAnswers: 0,
      incorrectAnswers: 0,
      accuracy: 0,
      avgTimePerQuestion: 0,
      activeSeconds: 0,
      questions: [],
    };
  }

  recordAnswer(
    questionId: number,
    ticket: number,
    userAnswer: number | number[],
    correctAnswer: number | number[],
    timeSpent: number
  ): void {
    if (!this.session) return;

    const now = Date.now();

    // Чистое время: суммируем только интервалы между ответами <= 5 минут
    if (this.lastActivityAt > 0) {
      const gap = now - this.lastActivityAt;
      if (gap <= ACTIVE_GAP_MS) {
        this.activeMs += gap;
      }
    } else {
      this.activeMs += FIRST_ANSWER_BASE_SECONDS * 1000;
    }
    this.lastActivityAt = now;

    const userAnswersArray = Array.isArray(userAnswer) ? userAnswer : [userAnswer];
    const correctAnswersArray = Array.isArray(correctAnswer) ? correctAnswer : [correctAnswer];

    const sortedUser = [...userAnswersArray].sort((a, b) => a - b);
    const sortedCorrect = [...correctAnswersArray].sort((a, b) => a - b);
    const isCorrect = sortedUser.length === sortedCorrect.length &&
                      sortedUser.every((val, idx) => val === sortedCorrect[idx]);

    const attempt: QuestionAttempt = {
      questionId,
      ticket,
      section: this.section,
      isCorrect,
      userAnswer,
      correctAnswer,
      timestamp: now,
      timeSpent,
    };

    this.questions.push(attempt);
    this.session.questions = this.questions;
    this.session.totalQuestions++;

    if (isCorrect) {
      this.session.correctAnswers++;
    } else {
      this.session.incorrectAnswers++;
    }

    this.session.accuracy = Math.round(
      (this.session.correctAnswers / this.session.totalQuestions) * 100
    );
  }

  finish(): void {
    if (!this.session) return;

    this.session.endTime = Date.now();
    const activeSeconds = Math.max(1, Math.round(this.activeMs / 1000));
    this.session.activeSeconds = activeSeconds;
    this.session.avgTimePerQuestion = Math.round(
      activeSeconds / Math.max(1, this.session.totalQuestions)
    );

    statisticsService.recordSession(this.session);
  }

  cancel(): void {
    this.session = null;
    this.questions = [];
    this.lastActivityAt = 0;
    this.activeMs = 0;
  }

  getStats(): SessionStats | null {
    return this.session;
  }
}
