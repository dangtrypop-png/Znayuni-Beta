import { describe, expect, it } from "vitest";
import { teacherReplies, MIN_TEACHER_REPLIES, quizSchema } from "@/lib/quiz";

describe("AI quiz rules", () => {
  it("locks the test until the teacher has explained twice", () => {
    const one = [{ from: "user", text: "Степени?" }, { from: "teacher", text: "Степень — это повторное умножение числа." }];
    expect(teacherReplies(one) >= MIN_TEACHER_REPLIES).toBe(false);
    expect(teacherReplies([...one, { from: "teacher", text: "a^m · a^n = a^(m+n), показатели складываются." }]) >= MIN_TEACHER_REPLIES).toBe(true);
  });
  it("accepts 3 to 5 questions only", () => {
    const q = { text: "?", answers: ["Верно", "Неверно"], correct: 0, hint: "" };
    expect(quizSchema.safeParse({ topic: "t", questions: [q, q] }).success).toBe(false);
    expect(quizSchema.safeParse({ topic: "t", questions: [q, q, q] }).success).toBe(true);
    expect(quizSchema.safeParse({ topic: "t", questions: Array(6).fill(q) }).success).toBe(false);
  });
});
