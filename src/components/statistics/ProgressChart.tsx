/**
 * ProgressChart — динамика точности по сессиям
 *
 * @description Ось X — номер сессии, подсказка показывает дату и объём;
 * посуточная агрегация остаётся только в календаре активности.
 */

import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';

export interface ProgressSeriesPoint {
  label: string;
  date: string;
  accuracy: number;
  totalQuestions: number;
  mode: string;
}

function SeriesTooltip({ active, payload }: {
  active?: boolean;
  payload?: Array<{ payload: ProgressSeriesPoint }>;
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="bg-white border rounded px-2 py-1 text-xs shadow">
      <p className="font-medium">Сессия {point.label} • {point.date}</p>
      <p>Точность: {point.accuracy}%</p>
      <p>Вопросов: {point.totalQuestions} ({point.mode})</p>
    </div>
  );
}

export function ProgressChart({ series }: { series: ProgressSeriesPoint[] }) {
  if (series.length === 0) {
    return <p className="text-sm text-slate-500">Нет данных для графика</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={series} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickFormatter={v => `${v}%`} />
        <Tooltip content={<SeriesTooltip />} />
        <Legend formatter={() => 'Точность %'} />
        <Line
          type="monotone"
          dataKey="accuracy"
          stroke="#3b82f6"
          strokeWidth={2}
          dot={{ r: 3 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export default ProgressChart;
