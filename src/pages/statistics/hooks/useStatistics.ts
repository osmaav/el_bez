/**
 * useStatistics — хук для управления статистикой
 *
 * @description Загрузка, экспорт, очистка статистики.
 * Подписка на elbez:stats-updated: завершение сессии в «Обучении»/
 * «Тренажёре»/«Экзамене» и кнопка «Очистить» обновляют снимок даже
 * когда вкладка статистики скрыта.
 * @version 2.0.0
 */

import { useState, useCallback, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { statisticsService, STATS_UPDATED_EVENT, bindStatisticsUser, hydrateStatisticsFromCloud } from '@/services/statisticsService';
import type { UserStatistics, SectionType } from '@/types';
import { toast as sonnerToast } from 'sonner';

export type StatisticsTab = 'overview' | SectionType;

interface UseStatisticsReturn {
  statistics: UserStatistics | null;
  isLoading: boolean;
  activeTab: StatisticsTab;
  setActiveTab: (tab: StatisticsTab) => void;
  refreshStatistics: () => Promise<void>;
  handleExport: () => void;
  handleClear: () => void;
}

export function useStatistics(): UseStatisticsReturn {
  const { user } = useAuth();
  const [statistics, setStatistics] = useState<UserStatistics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<StatisticsTab>('overview');

  // Загрузка статистики
  const loadStatistics = useCallback(async () => {
    const userId = user?.id || 'anonymous';
    bindStatisticsUser(userId);
    let stats = statisticsService.load(userId);
    if (!stats) {
      stats = await hydrateStatisticsFromCloud(userId);
    }
    if (!stats) {
      stats = statisticsService.initialize(userId);
    }
    setStatistics(stats);
    setIsLoading(false);
  }, [user]);

  // Мгновенное обновление при записи/очистке статистики из любого режима.
  useEffect(() => {
    const handleStatsUpdated = () => {
      loadStatistics();
    };
    window.addEventListener(STATS_UPDATED_EVENT, handleStatsUpdated);
    return () => window.removeEventListener(STATS_UPDATED_EVENT, handleStatsUpdated);
  }, [loadStatistics]);

  // Экспорт статистики
  const handleExport = useCallback(() => {
    const data = statisticsService.export();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `elbez-statistics-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    sonnerToast.success('Статистика экспортирована');
  }, []);

  // Очистка статистики
  const handleClear = useCallback(() => {
    if (confirm('Вы уверены, что хотите очистить всю статистику? Это действие необратимо.')) {
      statisticsService.clear();
      loadStatistics();
      sonnerToast.success('Статистика очищена');
    }
  }, [loadStatistics]);

  return {
    statistics,
    isLoading,
    activeTab,
    setActiveTab,
    refreshStatistics: loadStatistics,
    handleExport,
    handleClear,
  };
}

export default useStatistics;
