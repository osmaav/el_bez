/**
 * StatisticsSectionTab - Вкладка статистики конкретного раздела
 *
 * @description Сводка раздела, сессии раздела, слабые билеты с попытками
 * и баннер активного фильтра билетов. Агрегации считаются чисто от
 * statistics.sessions без обращений к localStorage в рендере.
 * @version 2.1.0
 */

import { useMemo } from 'react';
import type { StatisticsSectionTabProps } from '../types';
import type { SectionStats, SectionType, SessionStats } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  SessionsBarChart,
  WeakTopicsDetail,
} from '@/components/statistics/StatisticsCharts';
import { formatDuration } from '@/utils/formatDuration';
import { formatSectionId } from '@/utils/formatSectionId';
import { SECTIONS } from '@/constants/sections';
import { Eye } from 'lucide-react';

export interface WeakTopicRow {
  ticket: number;
  accuracy: number;
  attempts: number;
  correctAnswers: number;
  totalAnswers: number;
  section: SectionType;
}

/** Слабые билеты раздела: точность < 70% и >= 3 попыток */
function buildWeakTopics(sessions: SessionStats[], section: SectionType): WeakTopicRow[] {
  const ticketMap: Record<number, WeakTopicRow> = {};

  sessions.forEach(session => {
    if (session.section !== section) return;
    session.questions.forEach(q => {
      const entry = (ticketMap[q.ticket] ??= {
        ticket: q.ticket,
        accuracy: 0,
        attempts: 0,
        correctAnswers: 0,
        totalAnswers: 0,
        section,
      });
      entry.totalAnswers++;
      entry.attempts++;
      if (q.isCorrect) {
        entry.correctAnswers++;
      }
    });
  });

  return Object.values(ticketMap)
    .filter(t => {
      const accuracy = (t.correctAnswers / t.totalAnswers) * 100;
      return accuracy < 70 && t.attempts >= 3;
    })
    .map(t => ({
      ...t,
      accuracy: Math.round((t.correctAnswers / t.totalAnswers) * 100),
    }))
    .sort((a, b) => a.accuracy - b.accuracy);
}

export function StatisticsSectionTab({
  section,
  sectionStats,
  statistics,
  activeTickets,
  isFilterActive,
  onFilterByTicket,
  onResetFilter,
}: StatisticsSectionTabProps) {
  const sectionSessions = useMemo(
    () => statistics.sessions.filter(s => s.section === section),
    [statistics, section],
  );

  const weakTopics = useMemo(
    () => buildWeakTopics(statistics.sessions, section),
    [statistics, section],
  );

  const info = SECTIONS.find(s => s.id === section);

  if (!sectionStats) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-slate-500">
          Нет статистики по разделу {formatSectionId(section)}
        </CardContent>
      </Card>
    );
  }

  const stats: SectionStats = sectionStats;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{info?.name ?? formatSectionId(section)}</CardTitle>
          <CardDescription>{info?.description ?? 'Раздел выведен из каталога'}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-sm text-slate-500">Попыток</p>
              <p className="text-2xl font-bold">{stats.totalAttempts}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Точность</p>
              <p className="text-2xl font-bold">{stats.accuracy}%</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Лучший результат</p>
              <p className="text-2xl font-bold">{stats.bestScore ?? stats.accuracy}%</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Время обучения</p>
              <p className="text-2xl font-bold">{formatDuration(stats.totalTimeSpent)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <SessionsBarChart sessions={sectionSessions} />
        <WeakTopicsDetail
          weakTopics={weakTopics}
          activeTickets={activeTickets}
          onFilterByTicket={onFilterByTicket}
        />
      </div>

      {isFilterActive && (
        <div className="p-4 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-blue-600" />
              <span className="text-sm text-blue-700 dark:text-blue-300">
                Фильтр активен: показаны только выбранные билеты
                {activeTickets.length > 0 && ` (${activeTickets.join(', ')})`}
              </span>
            </div>
            <button
              onClick={onResetFilter}
              className="text-sm text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200"
            >
              Сбросить фильтр
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default StatisticsSectionTab;
