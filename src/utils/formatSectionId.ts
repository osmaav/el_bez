/**
 * formatSectionId — читаемое имя раздела из сырого ключа статистики
 */
export function formatSectionId(id: string): string {
  const match = id.match(/^(\d+)-(\d+)$/);
  return match ? `ЭБ ${match[1]}.${match[2]}` : id;
}

export default formatSectionId;
