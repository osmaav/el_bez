/**
 * StatisticsSection — Статистика обучения
 *
 * @description Отображение статистики и прогресса пользователя.
 * Обзор собран из мемоизированных селекторов useStatisticsData:
 * карточки, график по сериям сессий, список разделов с fallback-именем,
 * карточка слабых тем с билетами и попытками.
 * @version 4.0.0 (Обзор на мемоизированных селекторах)
 */

import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { AlertCircle } from 'lucide-react';

// Замена 1: импорт хука восстановлен (был закомментирован при живом вызове)
import { useStatistics } from './hooks';
import type { StatisticsTab } from './hooks';
import { useTicketFilter } from '@/hooks/useTicketFilter';
import { StatisticsHeader, StatisticsControls } from './components';
import { StatisticsOverviewTab } from './components/StatisticsOverviewTab';
import { StatisticsSectionTab } from './components/StatisticsSectionTab';
import { getActiveSections } from '@/shared/lib/sections';
import { SECTIONS } from '@/constants/sections';
import { useStatisticsData } from './hooks/useStatisticsData';
import { StatisticsOverviewCards } from '@/components/statistics/StatisticsOverviewCards';
import { SectionProgressList } from '@/components/statistics/SectionProgressList';
import { ProgressChart } from '@/components/statistics/ProgressChart';
import { WeakTopicsCard } from '@/components/statistics/WeakTopicsCard';

export const StatisticsSection: React.FC = () => {
  const {
    statistics,
    activeTab,
    setActiveTab,
    refreshStatistics,
    handleExport,
    handleClear,
  } = useStatistics();
  const { filterByTickets, resetTicketFilter, isFilterActive, activeTickets } = useTicketFilter();

  // Замена 2: мемоизированные селекторы (пересчёт по событию elbez:stats-updated)
  const data = useStatisticsData();

  // Получаем активные разделы (со статистикой)
  const activeSectionIds = React.useMemo(
    () => (statistics ? getActiveSections(statistics) : []),
    [statistics]
  );

  // Обновляем статистику при монтировании
  React.useEffect(() => {
    refreshStatistics();
  }, [refreshStatistics]);

  // Обновляем статистику при переключении на вкладку статистики
  React.useEffect(() => {
    refreshStatistics();
  }, [activeTab, refreshStatistics]);

  // Entries списка разделов: имя из реестра, fallback — formatSectionId внутри компонента
  const sectionEntries = React.useMemo(
    () =>
      data.sections.map(({ key, stats }) => {
        const info = SECTIONS.find(s => s.id === key);
        return { key, stats, name: info?.name, description: info?.description };
      }),
    [data.sections]
  );

  if (!statistics) {
    return (
      <div className="flex items-center justify-center h-[400px]">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <div className="text-muted-foreground">Загрузка статистики...</div>
        </div>
      </div>
    );
  }

  const handleFilterByTicket = (ticket: number) => {
    if (activeTickets.includes(ticket)) {
      const newTickets = activeTickets.filter(t => t !== ticket);
      if (newTickets.length === 0) {
        resetTicketFilter();
      } else {
        filterByTickets(newTickets);
      }
    } else {
      filterByTickets([...activeTickets, ticket]);
    }
  };

  // Литеральные классы сетки: Tailwind генерирует только классы,
  // присутствующие в исходнике как строки; тесты проверяют grid-cols-N
  const TABS_GRID_CLASSES: Record<number, string> = {
    1: 'grid-cols-1',
    2: 'grid-cols-2',
    3: 'grid-cols-3',
    4: 'grid-cols-4',
    5: 'grid-cols-5',
    6: 'grid-cols-6',
    7: 'grid-cols-7',
    8: 'grid-cols-8',
    9: 'grid-cols-9',
    10: 'grid-cols-10',
    11: 'grid-cols-11',
    12: 'grid-cols-12',
  };

  // Вычисляем количество колонок для TabsList (inline: Tailwind не генерирует динамические классы)
  const totalTabs = 1 + activeSectionIds.length; // overview + активные разделы
  const gridColsClass = TABS_GRID_CLASSES[Math.min(Math.max(totalTabs, 1), 12)];

  return (
    <div className="space-y-6">
      {/* Заголовок */}
      <StatisticsHeader />

      {/* Контролы */}
      <StatisticsControls
        onExport={handleExport}
        onClear={handleClear}
      />

      {/* Уведомление для новых пользователей */}
      {statistics.totalSessions === 0 && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            У вас пока нет пройденных сессий. Начните обучение в разделах
            «Обучение», «Тренажёр» или пройдите «Экзамен», чтобы увидеть статистику.
          </AlertDescription>
        </Alert>
      )}

      {/* Вкладки по разделам */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as StatisticsTab)}>
        <TabsList
          className={`grid w-full ${gridColsClass}`}
          style={
            totalTabs > 12
              ? { gridTemplateColumns: `repeat(${totalTabs}, minmax(0, 1fr))` }
              : undefined
          }
        >          <TabsTrigger value="overview">Обзор</TabsTrigger>
          {activeSectionIds.map((sectionId) => (
            <TabsTrigger key={sectionId} value={sectionId}>
              {SECTIONS.find(s => s.id === sectionId)?.name || sectionId}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Общий обзор */}
        <TabsContent value="overview" className="space-y-6">
          {/* Замена 3: карточки обзора, «Время обучения» = formatDuration + подпись «N сессий» */}
          <StatisticsOverviewCards
            totalSessions={data.totalSessions}
            totalQuestions={data.totalQuestions}
            overallAccuracy={data.overallAccuracy}
            totalTimeSeconds={data.totalTimeSeconds}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Замена 4: «Прогресс обучения» — точка на сессию, подсказка с датой */}
            <Card>
              <CardHeader>
                <CardTitle>Прогресс обучения</CardTitle>
                <CardDescription>Динамика точности ответов по сессиям</CardDescription>
              </CardHeader>
              <CardContent>
                <ProgressChart series={data.series} />
              </CardContent>
            </Card>

            {/* Замена 5: «Прогресс по разделам» — fallback-имя вместо сырого ключа */}
            <Card>
              <CardHeader>
                <CardTitle>Прогресс по разделам</CardTitle>
                <CardDescription>Статистика по каждому разделу подготовки</CardDescription>
              </CardHeader>
              <CardContent>
                <SectionProgressList entries={sectionEntries} />
              </CardContent>
            </Card>
          </div>

          {/* Замена 6: блок «Отличная работа!» / слабые темы с билетами и попытками */}
          <WeakTopicsCard
            topics={data.weakTopics}
            activeTickets={activeTickets}
            onFilterByTicket={handleFilterByTicket}
          />

          {/* Календарь активности, результаты сессий и фильтр билетов — прежний компонент */}
          <StatisticsOverviewTab
            statistics={statistics}
            activeTickets={activeTickets}
            isFilterActive={isFilterActive}
            onFilterByTicket={handleFilterByTicket}
            onResetFilter={resetTicketFilter}
          />
        </TabsContent>

        {/* Разделы */}
        {activeSectionIds.map((sectionId) => {
          const sectionStats = statistics.sections[sectionId];
          return (
            <TabsContent key={sectionId} value={sectionId} className="space-y-6">
              <StatisticsSectionTab
                section={sectionId}
                sectionStats={sectionStats}
                statistics={statistics}
                activeTickets={activeTickets}
                isFilterActive={isFilterActive}
                onFilterByTicket={handleFilterByTicket}
                onResetFilter={resetTicketFilter}
              />
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
};

export default StatisticsSection;
