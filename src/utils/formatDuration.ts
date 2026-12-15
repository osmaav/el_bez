/**
 * formatDuration — человекочитаемая длительность без противоречий единиц
 */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.max(0, Math.round(totalSeconds / 60));
  if (minutes < 60) return `${minutes}мин`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours}ч ${rest}мин` : `${hours}ч`;
}

export default formatDuration;
