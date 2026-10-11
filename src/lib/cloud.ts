import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type ProfileRow = Tables<"profiles">;
export type ExamRow = Tables<"exams">;
export type AnswerRow = Tables<"exam_answers">;

export type CloudState = { profile: ProfileRow; exams: ExamRow[]; studied: number; stickers: string[] };

export async function loadState(userId: string): Promise<CloudState> {
  const [p, e, s, st] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("exams").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("studied_topics").select("id", { count: "exact", head: true }).eq("user_id", userId),
    supabase.from("user_stickers").select("sticker_id").eq("user_id", userId),
  ]);
  if (p.error) throw p.error;
  let profile = p.data;
  if (!profile) {
    const ins = await supabase.from("profiles").insert({ user_id: userId }).select("*").single();
    if (ins.error) throw ins.error;
    profile = ins.data;
  }
  return { profile, exams: e.data ?? [], studied: s.count ?? 0, stickers: (st.data ?? []).map((r) => r.sticker_id) };
}

export async function updateProfile(userId: string, patch: Partial<ProfileRow>) {
  const { error } = await supabase.from("profiles").update(patch).eq("user_id", userId);
  if (error) console.error(error);
}

export type ExamResult = { exam_id: string; score: number; xp: number; correct: number; total: number; streak: number; streak_best: number; streak_grew: boolean; level: number; level_before: number; total_xp: number };

export async function completeExam(topic: string, mascot: string, answers: { question_text: string; options: string[]; user_answer: string | null; correct_answer: string }[], today: string) {
  const { data, error } = await supabase.rpc("complete_exam", { p_topic: topic, p_mascot: mascot, p_answers: answers, p_today: today });
  if (error) throw error;
  return data as unknown as ExamResult;
}

export async function loadAnswers(examId: string) {
  const { data, error } = await supabase.from("exam_answers").select("*").eq("exam_id", examId);
  if (error) throw error;
  return data;
}

export async function awardStickers(userId: string, ids: string[]) {
  if (!ids.length) return;
  await supabase.from("user_stickers").upsert(ids.map((sticker_id) => ({ user_id: userId, sticker_id })), { onConflict: "user_id,sticker_id", ignoreDuplicates: true });
}

export async function resetProgress(userId: string) {
  await Promise.all([
    supabase.from("exams").delete().eq("user_id", userId),
    supabase.from("studied_topics").delete().eq("user_id", userId),
    supabase.from("user_stickers").delete().eq("user_id", userId),
  ]);
  await updateProfile(userId, { xp: 0, level: 1, streak_current: 0, streak_best: 0, last_active_date: null, solved_count: 0 });
}
