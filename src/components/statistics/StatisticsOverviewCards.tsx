/**
 * StatisticsOverviewCards — карточки обзора
 *
 * @description Время обучения показано одной согласованной величиной
 * (formatDuration), подпись — число сессий; никакого «1ч / 44мин всего».
 */

import { Card, CardContent } from '@/components/ui/card';
import { BookOpen, Target, Award, Clock } from 'lucide-react';
import { formatDuration } from '@/utils/formatDuration';

export interface StatisticsOverviewCardsProps {
  totalSessions: number;
  totalQuestions: number;
  overallAccuracy: number;
  totalTimeSeconds: number;
}

export function StatisticsOverviewCards({
  totalSessions,
  totalQuestions,
  overallAccuracy,
  totalTimeSeconds,
}: StatisticsOverviewCardsProps) {
  const accuracyHint = overallAccuracy >= 90
    ? '↑Отличный результат'
    : overallAccuracy >= 70
      ? 'Хороший темп'
      : 'Требует внимания';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between text-sm text-slate-500">
            Всего сессий <BookOpen className="w-4 h-4" />
          </div>
          <p className="text-3xl font-bold mt-2">{totalSessions}</p>
          <p className="text-xs text-slate-500 mt-1">Пройденных тестирований</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between text-sm text-slate-500">
            Вопросов отвечено <Target className="w-4 h-4" />
          </div>
          <p className="text-3xl font-bold mt-2">{totalQuestions}</p>
          <p className="text-xs text-slate-500 mt-1">Общее количество</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between text-sm text-slate-500">
            Точность <Award className="w-4 h-4" />
          </div>
          <p className="text-3xl font-bold mt-2">{overallAccuracy}%</p>
          <p className="text-xs text-slate-500 mt-1">Правильных ответов</p>
          <p className="text-xs text-green-600 mt-1">{accuracyHint}</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between text-sm text-slate-500">
            Время обучения <Clock className="w-4 h-4" />
          </div>
          <p className="text-3xl font-bold mt-2">{formatDuration(totalTimeSeconds)}</p>
          <p className="text-xs text-slate-500 mt-1">{totalSessions} сессий</p>
        </CardContent>
      </Card>
    </div>
  );
}

export default StatisticsOverviewCards;
