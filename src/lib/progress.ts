import { Award, BookOpen, Crown, Flame, Footprints, Heart, Medal, Mountain, Rocket, Zap, type LucideIcon } from "lucide-react";
import type { Teacher } from "@/lib/characters";

export type Progress = {
  xp: number;
  byTeacher: Record<Teacher, number>;
  perfect: number;
  streak: number;
  maxStreak: number;
  last: string;
  badges: string[];
};

export const emptyProgress: Progress = { xp: 0, byTeacher: { yuni: 0, rei: 0 }, perfect: 0, streak: 1, maxStreak: 1, last: "", badges: [] };

export const LEVELS = [0, 100, 250, 450, 700, 1000, 1350, 1750, 2200, 2700];
export const LEVEL_TITLES = ["Новичок", "Ученик", "Искатель", "Знаток", "Мастер", "Эксперт", "Мудрец", "Гуру", "Профессор", "Легенда"];
export const MAX_LEVEL = 10;

export const levelOf = (xp: number) => LEVELS.filter((t) => xp >= t).length;
export function levelProgress(xp: number) {
  const lvl = levelOf(xp);
  if (lvl >= MAX_LEVEL) return { lvl, pct: 100, left: 0 };
  const from = (LEVELS[lvl - 1] ?? 0), to = (LEVELS[lvl] ?? LEVELS[LEVELS.length - 1] ?? 2700);
  return { lvl, pct: Math.round(((xp - from) / (to - from)) * 100), left: to - xp };
}
export const totalTopics = (p: Progress) => p.byTeacher.yuni + p.byTeacher.rei;

export type Badge = { id: string; name: string; desc: string; icon: LucideIcon; tone: number; goal: (p: Progress) => [number, number] };
export const BADGES: Badge[] = [
  { id: "first", name: "Первый шаг", desc: "Пройди первую тему", icon: Footprints, tone: 1, goal: (p) => [totalTopics(p), 1] },
  { id: "yuni", name: "Друг Юни", desc: "10 тем с Юни", icon: Heart, tone: 2, goal: (p) => [p.byTeacher.yuni, 10] },
  { id: "rei", name: "Друг Рэя", desc: "10 тем с Рэем", icon: Zap, tone: 3, goal: (p) => [p.byTeacher.rei, 10] },
  { id: "ace", name: "Отличник", desc: "Экзамен без ошибок", icon: Award, tone: 4, goal: (p) => [p.perfect, 1] },
  { id: "ace5", name: "Снайпер", desc: "5 экзаменов без ошибок", icon: Medal, tone: 5, goal: (p) => [p.perfect, 5] },
  { id: "week", name: "Неделя", desc: "Заходи 7 дней подряд", icon: Flame, tone: 6, goal: (p) => [p.maxStreak, 7] },
  { id: "ten", name: "Декада", desc: "Заходи 10 дней подряд", icon: Rocket, tone: 7, goal: (p) => [p.maxStreak, 10] },
  { id: "marathon", name: "Марафон", desc: "Пройди 25 тем", icon: BookOpen, tone: 8, goal: (p) => [totalTopics(p), 25] },
  { id: "half", name: "Полпути", desc: "Достигни 5 уровня", icon: Mountain, tone: 9, goal: (p) => [levelOf(p.xp), 5] },
  { id: "legend", name: "Легенда", desc: "Достигни 10 уровня", icon: Crown, tone: 10, goal: (p) => [levelOf(p.xp), 10] },
];
export const badgeDone = (b: Badge, p: Progress) => { const [v, g] = b.goal(p); return v >= g; };

const day = (d: Date) => d.toISOString().slice(0, 10);
export function touchStreak(p: Progress): Progress {
  const today = day(new Date());
  if (p.last === today) return p;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const streak = p.last === day(y) ? p.streak + 1 : 1;
  return withBadges({ ...p, last: today, streak, maxStreak: Math.max(p.maxStreak, streak) }).next;
}
export function withBadges(p: Progress) {
  const fresh = BADGES.filter((b) => !p.badges.includes(b.id) && badgeDone(b, p));
  return { next: { ...p, badges: [...p.badges, ...fresh.map((b) => b.id)] }, fresh };
}
