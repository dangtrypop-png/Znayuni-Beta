export type QuestId = "chess" | "question" | "exam";
export const DAILY_QUESTS = [
  { id: "chess", label: "Сыграть партию", xp: 50 },
  { id: "question", label: "Спросить учителя", xp: 30 },
  { id: "exam", label: "Сдать экзамен на 3+", xp: 100 },
] as const;
export type DailyState = { day: string; done: QuestId[] };
export function restoreDaily(value: unknown): DailyState {
  if (!value || typeof value !== "object") return { day: "", done: [] };
  const state = value as Record<string, unknown>;
  return { day: typeof state['day'] === "string" ? state['day'] : "", done: Array.isArray(state['done']) ? [...new Set(state['done'].filter((id): id is QuestId => DAILY_QUESTS.some((q) => q.id === id)))] : [] };
}
export function completeQuest(state: DailyState, id: QuestId, day: string) {
  const current = state.day === day ? state : { day, done: [] };
  if (current.done.includes(id)) return { state: current, xp: 0 };
  return { state: { day, done: [...current.done, id] }, xp: DAILY_QUESTS.find((q) => q.id === id)?.xp ?? 0 };
}
export type LearningAnswer = { question: string; options: string[]; user: string | null; correct: string };
export type LearningExam = { id: number; topic: string; answers: LearningAnswer[] };
export type LearningMistake = LearningAnswer & { id: string; topic: string };
export function pendingMistakes(exams: LearningExam[], resolved: string[]) {
  return exams.flatMap((exam) => exam.answers.flatMap((answer, index) => {
    const id = `${exam.id}:${index}`;
    return answer.user !== answer.correct && !resolved.includes(id) ? [{ ...answer, id, topic: exam.topic }] : [];
  }));
}
export function resolveMistake(resolved: string[], mistake: LearningMistake, answer: string) {
  return answer === mistake.correct ? [...new Set([...resolved, mistake.id])] : resolved;
}
export function welcomeCopy(hour: number, mistakes: number, allDone: boolean, streak: number) {
  if (mistakes) return "Давай поработаем над этой ошибкой?";
  if (allDone) return "Все цели дня готовы. Ты молодец!";
  if (streak > 1) return `Уже ${streak} дней вместе. Продолжим?`;
  if (hour < 6) return "Не забывай отдыхать. Я буду рядом утром!";
  if (hour < 12) return "Доброе утро! Разомнём мысли?";
  if (hour < 18) return "Привет! Что интересного узнаем сегодня?";
  return "Добрый вечер! Закрепим то, что узнали?";
}