/**
 * WeakTopicsCard — билеты, требующие повторения
 *
 * @description Порог сервиса сохранён (точность < 70% и >= 3 попыток);
 * карточка показывает точность и число попыток по каждому билету.
 */

import { Card, CardContent } from '@/components/ui/card';
import { TrendingUp, AlertTriangle } from 'lucide-react';

export interface WeakTopicRow {
  ticket: number;
  accuracy: number;
  attempts: number;
  correctAnswers: number;
  totalAnswers: number;
}

export interface WeakTopicsCardProps {
  topics: WeakTopicRow[];
  activeTickets?: number[];
  onFilterByTicket?: (ticket: number) => void;
}

export function WeakTopicsCard({ topics, activeTickets, onFilterByTicket }: WeakTopicsCardProps) {
  if (topics.length === 0) {
    return (
      <Card className="bg-green-50 border-green-200">
        <CardContent className="pt-6 flex items-start gap-3">
          <TrendingUp className="w-5 h-5 text-green-600 mt-0.5" />
          <div>
            <p className="font-semibold text-green-800">Отличная работа!</p>
            <p className="text-sm text-green-700">
              Нет тем, требующих дополнительного повторения
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center gap-2 mb-3">
          <AlertTriangle className="w-5 h-5 text-amber-500" />
          <p className="font-semibold">Требуют повторения</p>
        </div>
        <ul className="space-y-2">
          {topics.map(topic => (
              <li key={topic.ticket} className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  onClick={() => onFilterByTicket?.(topic.ticket)}
                  className={`px-2 py-0.5 rounded ${activeTickets?.includes(topic.ticket) ? 'bg-blue-100 text-blue-700' : 'hover:bg-slate-100'}`}
                >
                  Билет {topic.ticket}
                </button>
                <span className="text-slate-500">
                  {topic.correctAnswers}/{topic.totalAnswers} • попыток: {topic.attempts}
                </span>
                <span className="font-medium text-amber-600 w-12 text-right">{topic.accuracy}%</span>
              </li>
            )
          )}
        </ul>
      </CardContent>
    </Card>
  );
}

export default WeakTopicsCard;
