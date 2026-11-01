import { describe, expect, it } from "vitest";
import { restoreMessages, toTutorMessages, tutorRequestSchema } from "@/lib/tutor-chat";

const photo = "data:image/png;base64,aGVsbG8=";
describe("Tutor photo history", () => {
  it("sends a photo together with its question", () => {
    const messages = toTutorMessages([{ from: "user", text: "Прочитай задачу", image: photo }]);
    expect(messages[0]?.parts).toEqual([{ type: "text", text: "Прочитай задачу" }, { type: "file", mediaType: "image/png", url: photo }]);
    expect(tutorRequestSchema.safeParse({ teacher: "rei", style: "steps", messages }).success).toBe(true);
  });
  it("restores both sides and the photo after localStorage serialization", () => {
    const messages = [{ from: "user", text: "Задание", image: photo }, { from: "teacher", text: "Объяснение" }];
    localStorage.setItem("test-tutor", JSON.stringify(messages));
    expect(restoreMessages(JSON.parse(localStorage.getItem("test-tutor") ?? "[]"))).toEqual(messages);
    localStorage.removeItem("test-tutor");
  });
  it("does not send transient preview URLs or errors as model history", () => {
    expect(toTutorMessages([{ from: "user", text: "Вопрос", image: "blob:temporary" }, { from: "teacher", text: "Ошибка", error: true }])).toEqual([{ id: "tutor-0", role: "user", parts: [{ type: "text", text: "Вопрос" }] }]);
  });
});