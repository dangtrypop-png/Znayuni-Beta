import { z } from "zod";

export const quizQuestionSchema = z.object({
  text: z.string().min(1).max(500),
  answers: z.array(z.string().min(1).max(200)).min(2).max(4),
  correct: z.number().int().min(0),
  hint: z.string().max(600).default(""),
}).refine((q) => q.correct < q.answers.length && new Set(q.answers).size === q.answers.length);

export const quizSchema = z.object({
  topic: z.string().max(80).default("Новая тема"),
  questions: z.array(quizQuestionSchema).min(3).max(5),
});

export type QuizQuestion = z.infer<typeof quizQuestionSchema>;
export type QuizData = z.infer<typeof quizSchema>;

/** The quiz button unlocks only after the teacher has really explained something. */
export const MIN_TEACHER_REPLIES = 2;
export function teacherReplies(messages: { from: string; text: string; error?: boolean }[]): number {
  return messages.filter((m) => m.from === "teacher" && !m.error && m.text.trim().length > 20).length;
}
