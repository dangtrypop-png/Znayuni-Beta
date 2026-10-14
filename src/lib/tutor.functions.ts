import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { TUTOR_SYSTEM_PROMPT, styleHints } from "./tutor-prompt";

const input = z.object({
  teacher: z.string().max(20),
  style: z.string().max(20),
  history: z
    .array(z.object({ role: z.enum(["user", "model"]), text: z.string().max(4000) }))
    .min(1)
    .max(40),
});

export type TutorResult = { ok: true; text: string } | { ok: false; error: string };

export const askTutor = createServerFn({ method: "POST" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }): Promise<TutorResult> => {
    const key = process.env["GEMINI_API_KEY"];
    if (!key) return { ok: false, error: "Учитель ещё не подключён: не добавлен ключ Gemini." };
    const name = data.teacher === "rei" ? "Рэй (лис)" : "Юни (сова)";
    // Gemini requires the conversation to end with a user turn.
    const history = [...data.history];
    while (history.length && history[history.length - 1]!.role !== "user") history.pop();
    if (!history.length) return { ok: false, error: "Пустое сообщение." };
    try {
      const res = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: `${TUTOR_SYSTEM_PROMPT}\nТебя зовут ${name}. ${styleHints[data.style] ?? ""}` }],
            },
            contents: history.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
          }),
        },
      );
      if (res.status === 429) return { ok: false, error: "Слишком много вопросов подряд. Подожди минутку и попробуй снова." };
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        console.error("Gemini auth/request error", res.status, await res.text());
        return { ok: false, error: "Ключ Gemini не подходит или запрос отклонён." };
      }
      if (!res.ok) {
        console.error("Gemini error", res.status, await res.text());
        return { ok: false, error: "Учитель временно недоступен. Попробуй ещё раз чуть позже." };
      }
      const json = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
      };
      const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
      if (!text) return { ok: false, error: "Учитель не смог ответить на это. Попробуй переформулировать вопрос." };
      return { ok: true, text };
    } catch (e) {
      console.error("Gemini fetch failed", e);
      return { ok: false, error: "Нет связи с учителем. Проверь интернет и попробуй снова." };
    }
  });
