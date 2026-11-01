import { z } from "zod";
import type { UIMessage } from "ai";

export const imageDataSchema = z.string().max(1_500_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/);
export const tutorRequestSchema = z.object({
  teacher: z.enum(["yuni", "rei"]),
  style: z.enum(["short", "detailed", "steps"]),
  messages: z.array(z.object({
    id: z.string().max(100),
    role: z.enum(["user", "assistant"]),
    parts: z.array(z.union([
      z.object({ type: z.literal("text"), text: z.string().max(4000) }),
      z.object({ type: z.literal("file"), mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]), url: imageDataSchema }),
    ])).min(1).max(2),
  })).min(1).max(30),
}).refine((data) => data.messages.at(-1)?.role === "user", "Нужен вопрос ученика.")
  .refine((data) => data.messages.every((m) => m.parts.every((p) => p.type !== "file" || (m.role === "user" && p.url.startsWith(`data:${p.mediaType};`)))), "Некорректное фото.");

export type TutorMessage = { from: "user" | "teacher"; text: string; image?: string | undefined; error?: boolean };
export function toTutorMessages(messages: TutorMessage[]): UIMessage[] {
  return messages.filter((m) => !m.error).slice(-30).map((m, i) => ({
    id: `tutor-${i}`, role: m.from === "user" ? "user" : "assistant",
    parts: [
      { type: "text", text: m.text.slice(0, 4000) },
      ...(m.image && imageDataSchema.safeParse(m.image).success ? [{ type: "file" as const, mediaType: m.image.slice(5, m.image.indexOf(";")), url: m.image }] : []),
    ],
  }));
}

export function restoreMessages(value: unknown): TutorMessage[] {
  if (!Array.isArray(value)) return [];
  return value.filter((m) => m && (m.from === "user" || m.from === "teacher") && typeof m.text === "string").map((m) => ({
    from: m.from, text: m.text,
    ...(typeof m.image === "string" && imageDataSchema.safeParse(m.image).success ? { image: m.image } : {}),
    ...(m.error === true ? { error: true } : {}),
  }));
}

export async function prepareTutorPhoto(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Выбери фото JPG, PNG или WebP.");
  if (file.size > 15 * 1024 * 1024) throw new Error("Фото слишком большое. Выбери файл до 15 МБ.");
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Не удалось прочитать фото.");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.8);
    if (!imageDataSchema.safeParse(data).success) throw new Error("Фото слишком подробное. Обрежь его до задания.");
    return data;
  } finally { bitmap.close(); }
}