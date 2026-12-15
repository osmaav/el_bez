/**
 * useStatisticsData — мемоизированные селекторы статистики
 *
 * @description Пересчёт только по событию elbez:stats-updated или смене
 * раздела. version входит в возвращаемый снимок, поэтому зависимость
 * useMemo осмысленная и не предупреждается react-hooks/exhaustive-deps.
 */

import { useEffect, useMemo, useState } from 'react';
import { statisticsService, STATS_UPDATED_EVENT } from '@/services/statisticsService';
import type { SectionType } from '@/types';

export function useStatsVersion(): number {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const handler = () => setVersion(v => v + 1);
    window.addEventListener(STATS_UPDATED_EVENT, handler);
    return () => window.removeEventListener(STATS_UPDATED_EVENT, handler);
  }, []);

  return version;
}

export function useStatisticsData(currentSection?: SectionType) {
  const version = useStatsVersion();

  return useMemo(() => {
    const overview = statisticsService.load();
    return {
      version,
      overview,
      totalSessions: overview?.totalSessions ?? 0,
      totalQuestions: overview?.totalQuestionsAnswered ?? 0,
      overallAccuracy: overview?.overallAccuracy ?? 0,
      totalTimeSeconds: Object.values(overview?.sections || {})
        .reduce((sum, s) => sum + (s?.totalTimeSpent ?? 0), 0),
      sessions: statisticsService.getSessions(10),
      series: statisticsService.getSessionSeries(30),
      daily: statisticsService.getDailyActivity(60),
      sections: statisticsService.getAllSectionStats(),
      weakTopics: statisticsService.getWeakTopicsStats(currentSection),
    };
  }, [version, currentSection]);
}

export default useStatisticsData;
