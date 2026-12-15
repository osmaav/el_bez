/**
 * SectionProgressList — прогресс по разделам
 *
 * @description Имя раздела берётся из реестра, при отсутствии —
 * fallback formatSectionId, чтобы не показывать сырой ключ.
 */

import { Progress } from '@/components/ui/progress';
import { formatSectionId } from '@/utils/formatSectionId';
import type { SectionStats } from '@/types';

export interface SectionProgressEntry {
  key: string;
  name?: string;
  description?: string;
  stats: SectionStats;
}

export function SectionProgressList({ entries }: { entries: SectionProgressEntry[] }) {
  if (entries.length === 0) {
    return <p className="text-sm text-slate-500">Пока нет данных по разделам</p>;
  }

  return (
    <div className="space-y-4">
      {entries.map(({ key, name, description, stats }) => (
        <div key={key}>
          <div className="flex items-center justify-between mb-1">
            <div>
              <p className="font-semibold">{name ?? formatSectionId(key)}</p>
              <p className="text-xs text-slate-500">
                {description ?? 'Раздел выведен из каталога'}
              </p>
            </div>
            <span className="text-sm font-medium px-2 py-0.5 rounded-full bg-slate-100">
              {stats.accuracy}%
            </span>
          </div>
          <Progress value={stats.accuracy} className="h-2" />
          <div className="flex justify-between text-xs text-slate-500 mt-1">
            <span>Попыток: {stats.totalAttempts}</span>
            <span>
              Правильно: {stats.correctAnswers}/
              {stats.correctAnswers + stats.incorrectAnswers}
            </span>
            <span>Лучший: {stats.bestScore ?? stats.accuracy}%</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export default SectionProgressList;
