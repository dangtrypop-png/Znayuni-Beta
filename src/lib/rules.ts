// Pure rules mirrored by the complete_exam database function.
export const gradeOf = (correct: number, total: number) => (total > 0 ? 2 + Math.round((3 * correct) / total) : 2);
export const xpFor = (correct: number) => 40 + correct * 20;

export const isoDay = (d: Date) => {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, "0"), dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};
const prevDay = (today: string) => { const d = new Date(`${today}T12:00:00`); d.setDate(d.getDate() - 1); return isoDay(d); };

export function nextStreak(last: string | null, current: number, best: number, today: string) {
  const streak = last === today ? current : last === prevDay(today) ? current + 1 : 1;
  return { streak, best: Math.max(best, streak) };
}

export const averageScore = (scores: number[]) => (scores.length ? scores.reduce((s, v) => s + v, 0) / scores.length : null);

/** Monday-first week; marks days covered by the streak ending on `last`. */
export function weekMarks(today: string, last: string | null, streak: number) {
  const t = new Date(`${today}T12:00:00`);
  const monday = new Date(t); monday.setDate(t.getDate() - ((t.getDay() + 6) % 7));
  const end = last ? new Date(`${last}T12:00:00`) : null;
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday); d.setDate(monday.getDate() + i);
    const diff = end ? Math.round((end.getTime() - d.getTime()) / 86400000) : -1;
    return { label: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"][i]!, done: diff >= 0 && diff < streak, today: isoDay(d) === today };
  });
}

export const daysWord = (n: number) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? "день" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "дня" : "дней"; };
