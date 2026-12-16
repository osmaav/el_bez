/**
 * StatisticsOverviewTab - Вкладка обзора статистики
 *
 * @description Диаграмма результатов, календарь активности (считается чисто
 * от statistics.sessions), результаты по сессиям и баннер фильтра билетов.
 * Карточки обзора, график прогресса по сессиям, список разделов и слабые
 * темы рендерит страница из useStatisticsData — дублей здесь нет.
 * @version 2.1.0
 */

import { useMemo } from 'react';
import type { StatisticsOverviewTabProps } from '../types';
import type { DailyActivity, SessionStats } from '@/types';
import {
  ResultsPieChart,
  ActivityCalendar,
  SessionsBarChart,
} from '@/components/statistics/StatisticsCharts';
import { Eye } from 'lucide-react';

/** Посуточная агрегация без обращения к localStorage в рендере */
function buildDailyActivity(sessions: SessionStats[], days: number): DailyActivity[] {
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

  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  sessions.forEach(session => {
    if (session.startTime < cutoff) return;
    const dateStr = new Date(session.startTime).toISOString().split('T')[0];
    const bucket = activityMap[dateStr];
    if (!bucket) return;
    bucket.questionsAnswered += session.totalQuestions;
    bucket.correctAnswers += session.correctAnswers;
    bucket.sessionsCompleted += 1;
  });

  return Object.values(activityMap).sort((a, b) => a.date.localeCompare(b.date));
}

export function StatisticsOverviewTab({
  statistics,
  activeTickets,
  isFilterActive,
  onResetFilter,
}: StatisticsOverviewTabProps) {
  const dailyActivity = useMemo(
    () => buildDailyActivity(statistics.sessions, 90),
    [statistics],
  );

  return (
    <div className="space-y-6">
      {/* Диаграмма результатов и календарь активности */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ResultsPieChart
          correct={statistics.totalCorrectAnswers}
          incorrect={statistics.totalQuestionsAnswered - statistics.totalCorrectAnswers}
        />
        <ActivityCalendar data={dailyActivity} />
      </div>

      {/* Результаты по сессиям */}
      <SessionsBarChart sessions={statistics.sessions} />

      {/* Баннер активного фильтра билетов */}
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

export default StatisticsOverviewTab;
