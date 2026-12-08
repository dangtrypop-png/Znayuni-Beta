import { LearningMistakes } from "@/components/learning-mistakes";
import { DAILY_QUESTS, completeQuest, pendingMistakes, resolveMistake, restoreDaily, welcomeCopy, type QuestId, type LearningMistake } from "@/lib/daily-learning";
import { ChessSetup, ChessStickers, PawnIcon } from "@/components/chess-setup";
import { ChessGame } from "@/components/chess-game";
import { recordChessOutcome, restoreGame, type ChessSession, type ChessOutcome } from "@/lib/chess-game";
import { CHESS_LEVELS, chessStickerEarned, emptyChessProgress, restoreChessProgress, type ChessLevelId, type ChessColor } from "@/lib/chess-progress";
import { NotesStack } from "@/components/notes-stack";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, ArrowUp, Check, ChevronRight, Flag, Flame, History, LogOut, NotebookPen, Sticker, MoreHorizontal, Paperclip, RotateCcw, Settings, Sparkles, Star, X, BookOpen } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useBookNavigation, type BookDirection } from "@/hooks/use-book-navigation";
import { DefaultChatTransport, readUIMessageStream } from "ai";
import { MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputTextarea, PromptInputFooter, PromptInputSubmit } from "@/components/ai-elements/prompt-input";
import { prepareTutorPhoto, restoreMessages, toTutorMessages, type TutorMessage } from "@/lib/tutor-chat";
import { quizSchema, teacherReplies, MIN_TEACHER_REPLIES, type QuizQuestion } from "@/lib/quiz";
import { sfx, setSoundEnabled } from "@/lib/sfx";
import { TutorSuggestions } from "@/components/tutor-suggestions";
const STORE_KEY = "znayuni-state-v1";

import { Button } from "@/components/ui/button";
import { Onboarding, explanationOptions, type DemoProfile } from "@/components/onboarding";
import { characterImages, type Mood, type Teacher } from "@/lib/characters";
import { BADGES, LEVEL_TITLES, badgeDone, emptyProgress, levelOf, levelProgress, withBadges, type Badge, type Progress } from "@/lib/progress";
import { averageScore, daysWord, gradeOf, isoDay, nextStreak, weekMarks, xpFor } from "@/lib/rules";
import badgeAceAsset from "@/assets/badges/ace.png.asset.json";
const badgeAce = badgeAceAsset.url;
import badgeAce5Asset from "@/assets/badges/ace5.png.asset.json";
const badgeAce5 = badgeAce5Asset.url;
import badgeFirstAsset from "@/assets/badges/first.png.asset.json";
const badgeFirst = badgeFirstAsset.url;
import badgeHalfAsset from "@/assets/badges/half.png.asset.json";
const badgeHalf = badgeHalfAsset.url;
import badgeLegendAsset from "@/assets/badges/legend.png.asset.json";
const badgeLegend = badgeLegendAsset.url;
import badgeMarathonAsset from "@/assets/badges/marathon.png.asset.json";
const badgeMarathon = badgeMarathonAsset.url;
import badgeReiAsset from "@/assets/badges/rei.png.asset.json";
const badgeRei = badgeReiAsset.url;
import badgeTenAsset from "@/assets/badges/ten.png.asset.json";
const badgeTen = badgeTenAsset.url;
import badgeWeekAsset from "@/assets/badges/week.png.asset.json";
const badgeWeek = badgeWeekAsset.url;
import badgeYuniAsset from "@/assets/badges/yuni.png.asset.json";
const badgeYuni = badgeYuniAsset.url;

const badgeArt: Record<string, string> = {
  first: badgeFirst, yuni: badgeYuni, rei: badgeRei, ace: badgeAce, ace5: badgeAce5,
  week: badgeWeek, ten: badgeTen, marathon: badgeMarathon, half: badgeHalf, legend: badgeLegend,
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Юни и Рэй — учиться живо" },
      { name: "description", content: "Персональный учитель, который объясняет темы, тренирует и помогает расти." },
      { property: "og:title", content: "Юни и Рэй — учиться живо" },
      { property: "og:description", content: "Разбирай новые темы, проходи короткие экзамены и следи за прогрессом." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: App,
});

type Screen = "mistakes" | "chess" | "home" | "chat" | "quiz" | "result" | "streak" | "history" | "exam" | "settings" | "profile";
type Reward = { fromPct: number; toPct: number; xp: number; score: number; streak: number; last: string; grew: boolean; up: boolean; level: number; badges: Badge[] };
type Message = TutorMessage;
type ExamAnswer = { question: string; options: string[]; user: string | null; correct: string };
type Exam = { id: number; topic: string; score: number; correct: number; total: number; date: string; mascot: Teacher; answers: ExamAnswer[] };


const teacherCopy = {
  yuni: { name: "Юни", greetings: ["Рад тебя видеть!", "Привет! Что изучаем?", "Готов к новой теме?"], taps: ["Хи-хи, щекотно!", "Я тут!", "Давай учиться!", "Ты молодец!"] },
  rei: { name: "Рэй", greetings: ["Юху, ты здесь!", "Привет-привет!", "Погнали учиться!"], taps: ["Эй, это я!", "Ха-ха!", "Вперёд к пятёрке!", "Я в форме!"] },
};
const idle: { mood: Mood; text: string }[] = [
  { mood: "sing", text: "♪ Ла-ла-ла…" }, { mood: "eat", text: "Ням-ням…" }, { mood: "nails", text: "Хм-м-м…" },
];
const examples = ["Дроби", "Скорость в физике", "Времена в английском"];
const pick = <T,>(a: [T, ...T[]] | T[]): T => { const value = a[Math.floor(Math.random() * a.length)]; if (value === undefined) throw new Error("Empty selection"); return value; };
const fmt = (n: number) => n.toFixed(1).replace(".", ",");

export function detectSubject(t: string) {
  const s = t.toLowerCase();
  if (/дроб|числ|урав|матем|процент|алгебр|геометр/.test(s)) return "math";
  if (/физик|скорост|сил|энерг/.test(s)) return "physics";
  if (/англ|english|времен|present|past/.test(s)) return "english";
  return null;
}

function App() {
  const [chessProgress, setChessProgress] = useState(emptyChessProgress);
  const [chessLevel, setChessLevel] = useState<ChessLevelId | null>(null);
  const [chessColor, setChessColor] = useState<ChessColor>("random");
  const [chessSession, setChessSession] = useState<ChessSession | null>(null);
  const [playingChess, setPlayingChess] = useState(false);
  const recordedGames = useRef(new Set<string>());
  const [profile, setProfile] = useState<DemoProfile | null>(null);
  const { screen, turn, go: turnPage, reset: resetPages } = useBookNavigation<Screen>("home");
  const [chatDraft, setChatDraft] = useState("");
  const [chatPhoto, setChatPhoto] = useState<string>();
  const [teacher, setTeacher] = useState<Teacher>("yuni");
  const [mood, setMood] = useState<Mood>("wait");
  const [bubble, setBubble] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [typing, setTyping] = useState(false);
  const [solved, setSolved] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [picks, setPicks] = useState<(number | null)[]>([]);
  const [sound, setSound] = useState(true);
  const [detail, setDetail] = useState("steps");
  const [dark, setDark] = useState(false);
  const [reward, setReward] = useState<Reward | null>(null);
  const [topic, setTopic] = useState("Новая тема");
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const [exams, setExams] = useState<Exam[]>([]);
  const [openExam, setOpenExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [quizLoading, setQuizLoading] = useState(false);
  const [daily, setDaily] = useState(() => restoreDaily(null));
  const dailyRef = useRef(daily);
  const [resolved, setResolved] = useState<string[]>([]);
  const [activeMistake, setActiveMistake] = useState<string | null>(null);
  const [clock, setClock] = useState<Date | null>(null);
  useEffect(() => { setClock(new Date()); const timer = setInterval(() => setClock(new Date()), 60000); return () => clearInterval(timer); }, []);
  const mistakes = pendingMistakes(exams, resolved);
  const today = clock ? isoDay(clock) : "";
  const dailyDone = daily.day === today ? daily.done : [];
  function markQuest(id: QuestId, award = true) {
    const result = completeQuest(dailyRef.current, id, isoDay(new Date()));
    dailyRef.current = result.state; setDaily(result.state);
    if (award && result.xp) setProgress((p) => withBadges({ ...p, xp: p.xp + result.xp }).next);
    return result.xp;
  }
  function openMistake(id: string | null = null) { setActiveMistake(id); go("mistakes"); }
  function explainMistake(mistake: LearningMistake) {
    go("chat");
    void send(`Давай разберём мою ошибку по теме «${mistake.topic}». Вопрос: ${mistake.question}. Я ответил: ${mistake.user ?? "не ответил"}. Правильный ответ: ${mistake.correct}. Объясни, почему, и дай похожую задачу для закрепления.`);
  }
  useEffect(() => {
    if (screen !== "home" || !clock || !profile) return;
    setBubble(welcomeCopy(clock.getHours(), mistakes.length, dailyDone.length === DAILY_QUESTS.length, progress.streak));
    setMood(mistakes.length ? "listen" : dailyDone.length === DAILY_QUESTS.length ? "happy" : "wait");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, clock?.getHours(), clock ? isoDay(clock) : "", mistakes.length, dailyDone.length, profile?.name, teacher]);

  const sending = useRef(false);
  const activeRequest = useRef<AbortController | null>(null);
  const [chatError, setChatError] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        setChessProgress(restoreChessProgress(s.chessProgress));
        const savedDaily = restoreDaily(s.daily); dailyRef.current = savedDaily; setDaily(savedDaily);
        if (Array.isArray(s.resolved)) setResolved(s.resolved.filter((id: unknown) => typeof id === "string"));
        if (CHESS_LEVELS.some((l) => l.id === s.chessLevel)) setChessLevel(s.chessLevel);
        if (["white", "black", "random"].includes(s.chessColor)) setChessColor(s.chessColor);
        if (s.chessSession && typeof s.chessSession.id === "string" && CHESS_LEVELS.some((l) => l.id === s.chessSession.level) && ["w", "b"].includes(s.chessSession.color) && Array.isArray(s.chessSession.moves)) {
          try { restoreGame(s.chessSession.moves); setChessSession(s.chessSession); if (s.chessSession.recorded) recordedGames.current.add(s.chessSession.id); } catch { /* discard invalid games */ }
        }
        if (s.profile) { setProfile(s.profile); setTeacher(s.profile.teacher ?? "yuni"); }
        if (Array.isArray(s.messages)) setMessages(restoreMessages(s.messages));
        if (Array.isArray(s.exams)) setExams(s.exams);
        if (s.progress) setProgress({ ...emptyProgress, ...s.progress });
        if (typeof s.topic === "string") setTopic(s.topic);
        if (typeof s.detail === "string") setDetail(s.detail);
        if (typeof s.dark === "boolean") setDark(s.dark);
        if (typeof s.sound === "boolean") setSound(s.sound);
        if (typeof s.solved === "number") setSolved(s.solved);
      }
    } catch { /* ignore broken storage */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      if (!profile) { localStorage.removeItem(STORE_KEY); return; }
      const msgs = messages;
      localStorage.setItem(STORE_KEY, JSON.stringify({ profile: { ...profile, teacher, detail, dark }, messages: msgs, exams, progress, topic, detail, dark, sound, solved, chessProgress, chessLevel, chessColor, chessSession, daily, resolved }));
    } catch { setChatError("Не хватает места в браузере: переписка не сохранена. Освободи место перед обновлением страницы."); }
  }, [loaded, profile, teacher, messages, exams, progress, topic, detail, dark, sound, solved, chessProgress, chessLevel, chessColor, chessSession, daily, resolved]);

  useEffect(() => { setSoundEnabled(sound); }, [sound]);
  function changeSound(value: boolean) { setSoundEnabled(value); setSound(value); }
  useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);
  useEffect(() => { setBubble(pick(teacherCopy[teacher].greetings)); setMood("wait"); }, [teacher]);

  const copy = teacherCopy[teacher];
  const level = levelOf(progress.xp);
  const avg = averageScore(exams.map((e) => e.score));
  const average = avg === null ? "—" : fmt(avg);

  const say = (text: string, m: Mood, back = 1600) => { setBubble(text); setMood(m); if (back) window.setTimeout(() => setMood("wait"), back); };
  function go(next: Screen, direction: BookDirection = "forward") { setMenuOpen(false); if (next !== screen) sfx.page(); turnPage(next, direction); }
  function logout() {
    activeRequest.current?.abort();
    setMenuOpen(false);
    setChessProgress(emptyChessProgress()); setChessLevel(null); setChessColor("random");
    setChessSession(null); setPlayingChess(false); recordedGames.current.clear();
    setDaily(restoreDaily(null)); dailyRef.current = restoreDaily(null); setResolved([]); setActiveMistake(null);
    setProfile(null); setMessages([]); setExams([]); setProgress(emptyProgress);
    setReward(null); setOpenExam(null); setSolved(0); setTopic("Новая тема"); setChatDraft(""); setChatPhoto(undefined); resetPages();
  }

  function startChess() {
    setChessSession({ id: crypto.randomUUID(), level: chessLevel ?? "pawn", color: chessColor === "random" ? (Math.random() < .5 ? "w" : "b") : chessColor === "white" ? "w" : "b", moves: [], resigned: false, recorded: false });
    setPlayingChess(true);
  }
  function finishChess(outcome: ChessOutcome) {
    if (!chessSession || recordedGames.current.has(chessSession.id)) return;
    recordedGames.current.add(chessSession.id);
    const today = isoDay(new Date());
    setChessProgress((current) => recordChessOutcome(current, progress, chessSession.level, outcome, today).stats);
    setProgress((current) => recordChessOutcome(chessProgress, current, chessSession.level, outcome, today).progress);
    markQuest("chess");
  }

  async function send(text: string, image?: string) {
    const clean = text.trim();
    if ((!clean && !image) || sending.current) return;
    sending.current = true;
    const controller = new AbortController();
    activeRequest.current = controller;
    setChatError("");
    const userMsg: Message = { from: "user", text: clean || "Фото задания", image };
    const next = [...messages, userMsg];
    setMessages(next);
    if (!messages.length) setTopic(clean || "Задание с фото");
    say("Хм-м…", "listen", 0);
    setTyping(true);
    try {
      const transport = new DefaultChatTransport({ api: "/api/tutor", body: { teacher, style: detail } });
      const stream = await transport.sendMessages({ trigger: "submit-message", chatId: "tutor", messageId: undefined, messages: toTutorMessages(next), abortSignal: controller.signal });
      let answer = "";
      for await (const response of readUIMessageStream({ stream, terminateOnError: true })) {
        answer = response.parts.filter((p) => p.type === "text").map((p) => p.text).join("");
        setMessages([...next, { from: "teacher", text: answer }]);
      }
      if (!answer.trim()) throw new Error("Учитель не дал ответа на этот вопрос.");
      if (!controller.signal.aborted) { sfx.message(); markQuest("question"); }
      say("Ясно!", "happy");
    } catch (error) {
      if (!controller.signal.aborted) { setChatError(error instanceof Error ? error.message : "Нет связи с учителем."); say("Ой…", "sad"); }
    } finally { sending.current = false; setTyping(false); activeRequest.current = null; }
  }

  async function startQuiz() {
    if (quizLoading) return;
    setQuizLoading(true); setChatError(""); say(teacher === "rei" ? "Сочиняю задачки…" : "Составляю вопросы…", "listen", 0);
    try {
      const res = await fetch("/api/quiz", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teacher, messages: messages.filter((m) => !m.error).slice(-30).map((m) => ({ from: m.from, text: m.text.slice(0, 4000) })) }) });
      if (!res.ok) throw new Error((await res.text()) || "Не удалось составить тест.");
      const data = quizSchema.parse(await res.json());
      setQuestions(data.questions);
      if (data.topic && (topic === "Новая тема" || topic === "Задание с фото")) setTopic(data.topic);
      setQuestionIndex(0); setSelected(null); setChecked(false); setPicks([]); setMood("wait"); go("quiz");
    } catch (error) {
      setChatError(error instanceof Error ? error.message : "Не удалось составить тест."); say("Ой…", "sad");
    } finally { setQuizLoading(false); }
  }

  function checkAnswer() {
    if (selected === null) return;
    setChecked(true);
    setPicks((p) => { const n = [...p]; n[questionIndex] = selected; return n; });
    if (selected === questions[questionIndex]?.correct) { sfx.correct(); say("Точно!", "happy"); } else { sfx.wrong(); say("Ой…", "sad"); }
  }

  function nextQuestion() {
    if (questionIndex === questions.length - 1) {
      const all = [...picks]; all[questionIndex] = selected;
      const answers: ExamAnswer[] = questions.map((q, i) => ({
        question: q.text, options: q.answers,
        user: all[i] != null ? q.answers[all[i] ?? -1] ?? null : null,
        correct: q.answers[q.correct] ?? "",
      }));
      const correct = answers.filter((a) => a.user === a.correct).length;
      const score = gradeOf(correct, questions.length);
      const xp = xpFor(correct) + (score >= 3 ? markQuest("exam", false) : 0);
      const today = isoDay(new Date());
      const before = progress;
      const { streak, best } = nextStreak(before.last || null, before.streak, before.maxStreak, today);
      const grew = streak > before.streak;
      const nextBase: Progress = {
        ...before,
        xp: before.xp + xp,
        byTeacher: { ...before.byTeacher, [teacher]: before.byTeacher[teacher] + 1 },
        perfect: before.perfect + (correct === questions.length ? 1 : 0),
        streak, maxStreak: best, last: today,
      };
      const { next, fresh } = withBadges(nextBase);
      setProgress(next);
      const exam: Exam = { id: Date.now(), topic, score, correct, total: questions.length, date: today, mascot: teacher, answers };
      setExams((o) => [exam, ...o]);
      setReward({ fromPct: levelProgress(before.xp).pct, toPct: levelOf(next.xp) > levelOf(before.xp) ? 100 : levelProgress(next.xp).pct, xp, score, streak, last: today, grew, up: levelOf(next.xp) > levelOf(before.xp), level: levelOf(next.xp), badges: fresh });
      setMessages([]); setChatDraft(""); setChatPhoto(undefined); setTopic("Новая тема"); setSolved(0); setChatError("");
      go("result");
      return;
    }
    setQuestionIndex((v) => v + 1); setSelected(null); setChecked(false); setMood("wait");
  }

  return (
    <div className="app-shell">
      <div className="phone-frame">
        {quizLoading && <div className="quiz-loading" role="status"><div className="quiz-loading-card"><img src={characterImages[teacher].listen} alt="" /><strong>{copy.name} составляет вопросы…</strong><span>по теме нашего разговора</span><div className="quiz-loading-dots"><i/><i/><i/></div></div></div>}
        {!profile ? <Onboarding teacher={teacher} setTeacher={setTeacher} detail={detail} setDetail={setDetail} dark={dark} setDark={setDark}
          onComplete={(value) => { setProfile(value); setTeacher(value.teacher); setDetail(value.detail); setDark(value.dark); go("home"); }} /> : <>
        <div className={`book-pages ${turn ? `turning turn-${turn.direction}` : ""}`}>
        {(turn ? [turn.from, screen] : [screen]).map((page) => {
          const outgoing = page !== screen;
          return <div key={page} data-page={page} className={`book-page ${outgoing ? "page-outgoing" : "page-current"}`} inert={outgoing || Boolean(turn)} aria-hidden={outgoing || undefined}>
        {page === "home" && <Home teacher={teacher} mood={mood} bubble={bubble} name={copy.name} userName={profile.name} average={average} count={exams.length} level={level} streak={progress.streak} menuOpen={menuOpen} setMenuOpen={setMenuOpen}
          dailyDone={dailyDone} mistakes={mistakes} openMistake={openMistake}
          onTap={() => say(pick(copy.taps), "happy", 1200)}
          startTopic={() => { setBubble(pick(copy.greetings)); setMood("listen"); go("chat"); }} go={go} />}
        {page === "mistakes" && <LearningMistakes teacher={teacher} mistakes={mistakes} initialId={activeMistake} onResolve={(mistake, answer) => setResolved((r) => resolveMistake(r, mistake, answer))} onExplain={explainMistake} onBack={() => go("home", "back")}/>}
        {page === "chess" && (playingChess && chessSession ? <ChessGame key={chessSession.id} teacher={teacher} session={chessSession} stats={chessProgress} onChange={setChessSession} onFinish={finishChess} onExit={() => setPlayingChess(false)} onNew={startChess}/> : <ChessSetup teacher={teacher} progress={chessProgress} selected={chessLevel} color={chessColor} onSelect={setChessLevel} onColor={setChessColor} onBack={() => go("home", "back")} onStart={startChess} {...(chessSession ? chessSession.recorded ? { onStudy: () => setPlayingChess(true) } : { onResume: () => setPlayingChess(true) } : {})}/>)}
        {page === "chat" && <Chat text={chatDraft} setText={setChatDraft} image={chatPhoto} setImage={setChatPhoto} teacher={teacher} mood={mood} setMood={setMood} bubble={bubble} setBubble={setBubble} messages={messages} typing={typing} solved={teacherReplies(messages) >= MIN_TEACHER_REPLIES ? 1 : 0} send={send} go={go} error={chatError} stop={() => activeRequest.current?.abort()}
          early={() => { say("Рано!", "sad"); setMessages((o) => [...o, { from: "teacher", text: "Мы ещё толком ничего не разобрали — давай сначала разберём тему, а потом тест!" }]); }}
          startQuiz={startQuiz} />}
        {page === "quiz" && <Quiz questions={questions} teacher={teacher} mood={mood} index={questionIndex} selected={selected} checked={checked} setSelected={setSelected} checkAnswer={checkAnswer} nextQuestion={nextQuestion} go={go} />}
        {page === "result" && reward && <Result teacher={teacher} reward={reward} next={() => go(reward.grew ? "streak" : "home")} />}
        {page === "streak" && reward && <StreakScreen teacher={teacher} reward={reward} next={() => go("home")} />}
        {page === "history" && <HistoryScreen items={exams} average={average} go={go} open={(e) => { setOpenExam(e); go("exam"); }} />}
        {page === "exam" && openExam && <ExamDetail exam={openExam} go={go} />}
        {page === "profile" && <ProfileScreen mistakeCount={mistakes.length} openMistakes={() => openMistake()} chessProgress={chessProgress} profile={profile} progress={progress} items={exams} average={average} studied={exams.length} go={go} open={(e) => { setOpenExam(e); go("exam"); }} />}
        {page === "settings" && <SettingsScreen name={profile.name} setName={(n) => setProfile((p) => p && { ...p, name: n })} teacher={teacher} setTeacher={setTeacher} sound={sound} setSound={changeSound} detail={detail} setDetail={setDetail} dark={dark} setDark={setDark} logout={logout} reset={() => { setDaily(restoreDaily(null)); dailyRef.current = restoreDaily(null); setResolved([]); setChessSession(null); setPlayingChess(false); setChessProgress(emptyChessProgress()); setExams([]); setProgress(emptyProgress); setReward(null); }} go={go} />}
          </div>;
        })}
        </div>
        </>}
      </div>
    </div>
  );
}

function Home({ dailyDone, mistakes, openMistake, teacher, mood, bubble, name, userName, average, count, level, streak, menuOpen, setMenuOpen, onTap, startTopic, go }: { dailyDone: QuestId[]; mistakes: LearningMistake[]; openMistake: (id: string | null) => void; teacher: Teacher; mood: Mood; bubble: string; name: string; userName: string; average: string; count: number; level: number; streak: number; menuOpen: boolean; setMenuOpen: (v: boolean) => void; onTap: () => void; startTopic: () => void; go: (s: Screen, direction?: BookDirection) => void }) {
  const [jump, setJump] = useState(0);
  const [questsOpen, setQuestsOpen] = useState(false);
  return <section className="screen home-screen">
    <header className="topbar entrance">
      <Button variant="bare" size="bare" aria-label="Профиль" className={`lvl-avatar lvl-${level}`} onClick={() => go("profile")}>{(userName.trim()[0] ?? name[0] ?? "Я").toUpperCase()}<em>{level}</em></Button>
      <div className="streak"><Flame size={16} fill="currentColor"/><strong>{streak}</strong><span>{daysWord(streak)}</span></div>
      <div className="menu-wrap">
        <Button size="icon" variant="soft" aria-label="Открыть меню" onClick={() => setMenuOpen(!menuOpen)}><MoreHorizontal /></Button>
        {menuOpen && <><div className="menu-scrim" onClick={() => setMenuOpen(false)} /><div className="quick-menu">
          <Button variant="bare" size="bare" onClick={() => go("history")}><History size={18}/><span>История</span><ChevronRight size={16}/></Button>
          <Button variant="bare" size="bare" onClick={() => go("settings")}><Settings size={18}/><span>Настройки</span><ChevronRight size={16}/></Button>
        </div></>}
      </div>
    </header>
    <div className="book-heading" translate="no"><span className="book-kicker">ТВОЯ ИСТОРИЯ ЗНАНИЙ</span><h1><span>Знаюни</span><span className="heading-star" aria-hidden="true">{"\n"}</span></h1></div>
    <main className="home-main">
      <div key={bubble} className="speech pop"><p>{bubble}</p><i /></div>
      <Button variant="bare" size="bare" className="character-stage" aria-label={`Потрогать ${name}`} onClick={() => { setJump((j) => j + 1); onTap(); }}>
        <div className="character-sketch" aria-hidden="true"><i/><b/></div>
        <img key={jump} className={`character ${jump ? "jump" : "breathing"}`} src={characterImages[teacher][mood]} alt={`${name}, ваш учитель`} draggable={false} />
      </Button>
    </main>
    <footer className="home-footer entrance entrance-two">
      <div className="chips">
        <Button variant="bare" size="bare" className="chip" onClick={() => go("history")}><BookOpen size={16}/><strong>{count}</strong><span>тем</span></Button>
        <Button variant="bare" size="bare" className="chip" onClick={() => go("history")}><Star size={16}/><strong>{average}</strong><span>оценка</span></Button>
      </div>
      <div className="home-actions"><Button variant="primary" size="lg" className="press" onClick={startTopic}>Новая тема <span className="cta-arrow"><ChevronRight size={20}/></span></Button><Button variant="soft" size="icon" className="home-chess-button" title="Шахматы" aria-label="Шахматы" onClick={() => go("chess")}><PawnIcon/></Button></div>
      {mistakes[0] && <Button variant="bare" size="bare" className="home-mistake" onClick={() => openMistake(mistakes[0]?.id ?? null)}><RotateCcw size={18}/><span><strong>Давай поработаем над этой ошибкой</strong><small>{mistakes[0].topic} · {mistakes.length} не разобрано</small></span><ChevronRight size={18}/></Button>}
      <div className="daily-section"><Button variant="bare" size="bare" className="daily-toggle" aria-expanded={questsOpen} onClick={() => setQuestsOpen((v) => !v)}><Sparkles size={18}/><strong>Цели дня</strong><span>{dailyDone.length}/3</span><ChevronRight size={16} className={questsOpen ? "expanded" : ""}/></Button>
        {questsOpen && <div className="daily-list entrance">{DAILY_QUESTS.map((q) => <Button variant="bare" size="bare" key={q.id} className={`daily-row ${dailyDone.includes(q.id) ? "done" : ""}`} onClick={() => { if (dailyDone.includes(q.id)) return; if (q.id === "chess") go("chess"); else if (q.id === "question") startTopic(); else go("chat"); }}><span className="quest-check">{dailyDone.includes(q.id) ? <Check size={14}/> : <span/>}</span><span>{q.label}</span><small>{dailyDone.includes(q.id) ? "Готово" : `+${q.xp} XP`}</small></Button>)}</div>}
      </div>
      <div className="page-colophon"><span>{"\n"}</span><span>{"\n"}</span></div>
    </footer>
  </section>;
}


function Confetti() {
  const colors = ["var(--primary)", "var(--sky)", "var(--accent)", "oklch(0.86 0.15 92)", "oklch(0.78 0.12 150)"];
  return <div className="confetti" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ ["--x" as string]: `${(i * 37) % 100}%`, ["--d" as string]: `${(i % 7) * 90}ms`, ["--r" as string]: `${(i * 53) % 360}deg`, ["--c" as string]: colors[i % colors.length], ["--s" as string]: `${0.9 + (i % 4) * 0.25}` }} />)}</div>;
}

function BackHeader({ title, onBack, action }: { title: string; onBack: () => void; action?: React.ReactNode }) {
  return <header className="page-header"><Button variant="soft" size="icon" onClick={onBack} aria-label="Назад"><ArrowLeft/></Button><h1>{title}</h1><div className="header-action">{action}</div></header>;
}

function Chat({ text, setText, image, setImage, teacher, mood, setMood, bubble, setBubble, messages, typing, solved, send, go, early, startQuiz, error, stop }: { teacher: Teacher; mood: Mood; setMood: (m: Mood) => void; bubble: string; setBubble: (s: string) => void; messages: Message[]; typing: boolean; solved: number; send: (t: string, img?: string) => void; go: (s: Screen, direction?: BookDirection) => void; early: () => void; startQuiz: () => void; error: string; stop: () => void; text: string; setText: (text: string) => void; image: string | undefined; setImage: (image: string | undefined) => void }) {
  const [shake, setShake] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const feed = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [photoError, setPhotoError] = useState("");
  const [preparing, setPreparing] = useState(false);
  const ready = solved > 0;
  const [open, setOpen] = useState(false);

  useEffect(() => { feed.current?.scrollTo({ top: feed.current.scrollHeight, behavior: "smooth" }); }, [messages, typing]);
  useEffect(() => {
    const t = window.setTimeout(() => { const i = pick(idle); setMood(i.mood); setBubble(i.text); }, 9000);
    return () => window.clearTimeout(t);
  }, [messages, text, setMood, setBubble]);

  function submit(t = text) { if (typing || preparing || (!t.trim() && !image)) return; send(t, image); setText(""); setImage(undefined); setOpen(false); }

  return <section className={`screen chat-screen tone-${teacher}`}>
    <BackHeader title={teacherCopy[teacher].name} onBack={() => go("home", "back")} />
    <div className="teacher-card">
      <img src={characterImages[teacher][mood]} alt="Учитель" />
      <div key={bubble} className="card-bubble pop">{bubble}</div>
      <NotesStack />
    </div>
    <div className="messages" ref={feed}>
      {!messages.length && <div className="empty-chips">{examples.map((e, i) => <Button variant="bare" size="bare" key={e} className="chip entrance" style={{ animationDelay: `${i * 60}ms` }} onClick={() => submit(e)}>{e}</Button>)}</div>}
      {messages.map((m, i) => {
        const first = m.from === "teacher" && messages[i - 1]?.from !== "teacher";
        return <div key={i} className={`row ${m.from}`}>
          {m.from === "teacher" && (first ? <img className="mini-avatar" src={characterImages[teacher].happy} alt="" /> : <span className="mini-avatar" />)}
          <div className={`message ${m.from}`}>{m.image && <img className="msg-img" src={m.image} alt="Фото задания" />}{m.from === "teacher" ? <MessageResponse>{m.text}</MessageResponse> : m.text}</div>
        </div>;
      })}
      {typing && <div className="row teacher"><img className="mini-avatar" src={characterImages[teacher].happy} alt="" /><div className="message teacher typing"><i/><i/><i/></div></div>}
    </div>
    <div className="composer-wrap">
      {!open && !image ? <div className="composer-pills">
        <Button variant="bare" size="bare" type="button" disabled={typing || preparing} className="round-btn" aria-label="Прикрепить фото" onClick={() => setOpen(true)}><Paperclip size={19}/></Button>
        <Button variant="bare" size="bare" type="button" className="pill-input" onClick={() => setOpen(true)}>{text || "Спроси учителя…"}</Button>
        <Button variant="bare" size="bare" type="button" key={shake} className={`round-btn exam ${ready ? "ready" : ""} ${shake ? "shake" : ""}`} aria-label="Начать экзамен"
          onClick={() => { if (ready) setConfirm(true); else { setShake((s) => s + 1); early(); } }}><Flag size={18}/></Button>
      </div> : <div className="composer-open">
      <Button variant="bare" size="bare" type="button" className="composer-close" aria-label="Свернуть" onClick={() => setOpen(false)}><X size={14}/></Button>
      {messages.some((m) => m.from === "teacher" && !m.error && m.text.trim()) && <TutorSuggestions disabled={typing || preparing} onSend={(prompt) => send(prompt)} />}
      {(error || photoError) && <p className="onboarding-error chat-error" role="alert">{photoError || error}</p>}
      {image && <div className="attach-preview pop"><img src={image} alt="Превью" /><Button variant="bare" size="bare" onClick={() => setImage(undefined)} aria-label="Убрать фото"><X size={14}/></Button></div>}
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; setPreparing(true); setPhotoError(""); try { setImage(await prepareTutorPhoto(f)); } catch (err) { setPhotoError(err instanceof Error ? err.message : "Не удалось прочитать фото."); } finally { setPreparing(false); } }} />
      <PromptInput className="tutor-composer" onSubmit={() => submit()}>
        <PromptInputTextarea ref={input} value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} placeholder="Сообщение" aria-label="Сообщение" />
        <PromptInputFooter>
        <Button variant="bare" size="bare" type="button" disabled={typing || preparing} className="round-btn" aria-label="Прикрепить фото" title="Прикрепить фото" onClick={() => file.current?.click()}><Paperclip size={19}/></Button>
        <PromptInputSubmit variant="bare" className="tutor-send" status={typing ? "streaming" : "ready"} onStop={stop} disabled={!typing && (preparing || (!text.trim() && !image))} aria-label={typing ? "Остановить" : "Отправить"}>{typing ? <X size={18}/> : <ArrowUp size={18}/>}</PromptInputSubmit>
        <Button variant="bare" size="bare" type="button" key={shake} className={`round-btn exam ${ready ? "ready" : ""} ${shake ? "shake" : ""}`} aria-label="Начать экзамен"
          onClick={() => { if (ready) setConfirm(true); else { setShake((s) => s + 1); early(); } }}><Flag size={18}/></Button>
        </PromptInputFooter>
      </PromptInput>
      </div>}
      {(error || photoError) && !open && <p className="onboarding-error chat-error" role="alert">{photoError || error}</p>}
    </div>
    {confirm && <Sheet title="Начать экзамен?" text="Учитель составит 3–5 вопросов по теме: теория и практика." ok="Начать" onOk={() => { setConfirm(false); startQuiz(); }} onCancel={() => setConfirm(false)} />}
  </section>;
}

function Sheet({ title, text, ok, danger, onOk, onCancel }: { title: string; text: string; ok: string; danger?: boolean; onOk: () => void; onCancel: () => void }) {
  return <div className="sheet-scrim" onClick={onCancel}><div className="sheet" onClick={(e) => e.stopPropagation()}>
    <i className="grabber" /><h2>{title}</h2><p>{text}</p>
    <Button variant={danger ? "danger" : "primary"} size="lg" className="w-full" onClick={onOk}>{ok}</Button>
    <Button variant="ghost" size="lg" className="w-full" onClick={onCancel}>Отмена</Button>
  </div></div>;
}

function Quiz({ questions, teacher, mood, index, selected, checked, setSelected, checkAnswer, nextQuestion, go }: { questions: QuizQuestion[]; teacher: Teacher; mood: Mood; index: number; selected: number | null; checked: boolean; setSelected: (v: number) => void; checkAnswer: () => void; nextQuestion: () => void; go: (s: Screen, direction?: BookDirection) => void }) {
  const question = questions[index];
  if (!question) return null;
  return <section className="screen quiz-screen">
    <div className="quiz-top"><Button size="icon" variant="ghost" onClick={() => go("chat", "back")} aria-label="Закрыть"><X/></Button><div className="progress"><i style={{ width: `${((index + 1) / questions.length) * 100}%` }}/></div><span>{index + 1}/{questions.length}</span></div>
    <div className="quiz-character"><img src={characterImages[teacher][mood]} alt="Учитель" /></div>
    <main key={index} className="quiz-body screen"><span className="eyebrow">Экзамен</span><h1>{question.text}</h1><div className="answers">
      {question.answers.map((answer, ai) => {
        const ok = checked && ai === question.correct;
        const bad = checked && selected === ai && !ok;
        return <Button variant="bare" size="bare" key={answer} className={`answer ${selected === ai ? "selected" : ""} ${ok ? "correct" : ""} ${bad ? "wrong shake" : ""}`} onClick={() => { if (!checked) { sfx.select(); setSelected(ai); } }} disabled={checked}><span>{String.fromCharCode(65 + ai)}</span>{answer}{ok && <Check size={20}/>}</Button>;
      })}
    </div>{checked && <div className="feedback entrance"><strong>{selected === question.correct ? "Точно!" : "Почти."}</strong><span>{question.hint}</span></div>}</main>
    <footer className="sticky-action"><Button variant="primary" size="lg" className="w-full press" disabled={selected === null} onClick={checked ? nextQuestion : checkAnswer}>{checked ? (index === questions.length - 1 ? "Результат" : "Дальше") : "Проверить"}</Button></footer>
  </section>;
}

function Result({ teacher, reward, next }: { teacher: Teacher; reward: Reward; next: () => void }) {
  const good = reward.score >= 4;
  const [pct, setPct] = useState(reward.fromPct);
  useEffect(() => { sfx.win(); const t = window.setTimeout(() => setPct(reward.toPct), 1200); return () => window.clearTimeout(t); }, [reward]);
  return <section className="screen result-screen celebrate">{good && <Confetti />}<div className="result-burst"><Star/><Star/><Sparkles/></div>
    <img className="result-character celebrate-mascot" src={characterImages[teacher][reward.score >= 3 ? "happy" : "sad"]} alt="Результат"/>
    <span className="eyebrow">Тема завершена</span><h1>{good ? "Вот это мощно!" : reward.score === 3 ? "Хороший шаг!" : "Уже ближе"}</h1>
    <div className="result-stats">
      <div className="result-stat reveal" style={{ animationDelay: "500ms" }}><Sparkles size={20}/><strong>+{reward.xp}</strong><span>XP</span></div>
      <div className="result-stat reveal" style={{ animationDelay: "900ms" }}><Star size={20}/><strong>{reward.score}</strong><span>оценка</span></div>
    </div>
    <div className="result-xp reveal" style={{ animationDelay: "1100ms" }}><div className="xp-bar"><i style={{ width: `${pct}%` }} /></div><span>{reward.up ? `Новый уровень ${reward.level}!` : `Уровень ${reward.level}`}</span></div>
    <div className="result-actions"><Button variant="primary" size="lg" className="w-full press" onClick={next}>Дальше <ChevronRight size={20}/></Button></div></section>;
}

function StreakScreen({ teacher, reward, next }: { teacher: Teacher; reward: Reward; next: () => void }) {
  const marks = weekMarks(isoDay(new Date()), reward.last, reward.streak);
  useEffect(() => { const t = window.setTimeout(() => sfx.fire(), 300); return () => window.clearTimeout(t); }, []);
  return <section className="screen result-screen streak-screen">
    <div className="streak-scene"><img className="streak-mascot celebrate-mascot" src={characterImages[teacher].happy} alt=""/><div className="paper-flame" aria-hidden="true"><Flame fill="currentColor"/></div></div>
    <div className="streak-count reveal" style={{ animationDelay: "400ms" }}><strong>{reward.streak}</strong><span>{daysWord(reward.streak)} подряд</span></div>
    <p>{reward.grew ? "Огонёк разгорелся! Возвращайся завтра." : "Сегодня огонёк уже горит — так держать!"}</p>
    <div className="week-row">{marks.map((m, i) => <div key={m.label} className={`week-day reveal ${m.done ? "done" : ""} ${m.today ? "today" : ""}`} style={{ animationDelay: `${700 + i * 80}ms` }}><i>{m.done ? <Flame size={16} fill="currentColor"/> : null}</i><span>{m.label}</span></div>)}</div>
    <div className="result-actions"><Button variant="primary" size="lg" className="w-full press" onClick={next}>На главную</Button></div></section>;
}

const dateOf = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });

function ExamRowView({ e, i, open }: { e: Exam; i: number; open: (e: Exam) => void }) {
  return <Button variant="bare" size="bare" className="history-row entrance" style={{ animationDelay: `${i * 50}ms` }} onClick={() => open(e)}><div className="history-icon"><Check/></div><div><strong>{e.topic}</strong><span>{dateOf(e.date)}</span></div><b>{e.score}</b></Button>;
}

function ProfileScreen({ mistakeCount, openMistakes, chessProgress, profile, progress, items, average, studied, go, open }: { mistakeCount: number; openMistakes: () => void; chessProgress: ReturnType<typeof emptyChessProgress>; profile: DemoProfile; progress: Progress; items: Exam[]; average: string; studied: number; go: (s: Screen, direction?: BookDirection) => void; open: (e: Exam) => void }) {
  const { lvl, pct, left } = levelProgress(progress.xp);
  const earned = BADGES.filter((b) => progress.badges.includes(b.id)).length + CHESS_LEVELS.filter((l) => chessStickerEarned(chessProgress, l.id)).length;
  return <section className="screen content-screen notebook-screen"><BackHeader title="Мой блокнот" onBack={() => go("home", "back")} /><main className={`content-body notebook lvl-${lvl}`}>
    <div className="demo-profile"><h2>{profile.name}</h2><p>{profile.email}</p></div>
    <div className="notebook-holes" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
    <div className="profile-head notebook-cover">
      <span className="tape tape-top" aria-hidden="true" />
      <div className={`emblem lvl-${lvl}`} style={{ ["--pct" as string]: pct }}><div><small>УРОВЕНЬ</small><strong>{lvl}</strong></div></div>
      <div className="level-copy"><span>Сейчас ты</span><h2>{LEVEL_TITLES[lvl - 1]}</h2><p>{left ? `${progress.xp} XP · ещё ${left} до нового уровня` : `${progress.xp} XP · вершина достигнута`}</p></div>
      <div className="xp-sketch"><div className="xp-bar"><i style={{ width: `${pct}%` }}/></div><b>{pct}%</b></div>
    </div>
    <div className="stat-grid">
      {[[studied, "тем изучено"], [progress.maxStreak, "макс. стрик"], [progress.streak, "стрик сейчас"], [average, "средняя оценка"]].map(([v, l], i) => <div key={l as string} className={`stat note note-${i + 1}`} style={{ animationDelay: `${i * 50}ms` }}><strong>{v}</strong><span>{l}</span></div>)}
    </div>
    <Button variant="outline" className="notebook-mistakes" onClick={openMistakes}><RotateCcw size={18}/>Работа над ошибками <b>{mistakeCount}</b><ChevronRight size={18}/></Button>
    <div className="pencil-title"><h3>История экзаменов</h3><span>{items.length} записей</span></div>
    <div className="history-paper">{items.length ? items.slice(0, 5).map((e, i) => <ExamRowView key={e.id} e={e} i={i} open={open}/>) : <div className="empty-state"><Sparkles/><p>Здесь появится твоя первая запись после темы.</p></div>}</div>
    <div className="pencil-title sticker-title"><h3>Коллекция наклеек</h3><span>{earned}/{BADGES.length + CHESS_LEVELS.length}</span></div>
    <div className="badge-grid">{BADGES.map((b, i) => { const done = progress.badges.includes(b.id); const [v, g] = b.goal(progress); return <div key={b.id} className={`badge sticker-${i + 1} ${done ? "earned" : "locked"}`} style={{ animationDelay: `${i * 40}ms` }}><div className="sticker-art"><img src={badgeArt[b.id]} alt={b.name}/>{!done && <span className="lock-mark">?</span>}</div><strong>{b.name}</strong><small>{done ? "Получено" : `${Math.min(v, g)}/${g} · ${b.desc}`}</small></div>; })}</div>
    <div className="chess-section-heading"><h3>Шахматные наклейки</h3></div><ChessStickers progress={chessProgress}/>
  </main></section>;
}

function HistoryScreen({ items, average, go, open }: { items: Exam[]; average: string; go: (s: Screen, direction?: BookDirection) => void; open: (e: Exam) => void }) {
  return <section className="screen content-screen"><BackHeader title="История" onBack={() => go("home", "back")} action={<div className="mini-score"><Star size={15} fill="currentColor"/>{average}</div>}/><main className="content-body"><div className="section-title"><h3>Экзамены</h3><span>{items.length}</span></div>{items.length ? items.map((e, i) => <ExamRowView key={e.id} e={e} i={i} open={open}/>) : <div className="empty-state"><Sparkles/><p>Заверши первую тему, и здесь появится твой прогресс.</p></div>}</main></section>;
}

function ExamDetail({ exam, go }: { exam: Exam; go: (s: Screen, direction?: BookDirection) => void }) {
  return <section className="screen content-screen"><BackHeader title={exam.topic} onBack={() => go("history", "back")} action={<div className="mini-score"><Star size={15} fill="currentColor"/>{exam.score}</div>}/><main className="content-body">
    <span className="eyebrow">{dateOf(exam.date)} · {exam.correct} из {exam.total}</span>
    {exam.answers.map((r, i) => <div key={i} className="exam-question entrance" style={{ animationDelay: `${i * 60}ms` }}>
      <h3>{r.question}</h3><div className="answers">{r.options.map((o, ai) => { const ok = o === r.correct; const bad = o === r.user && !ok; return <div key={o} className={`answer ${ok ? "correct" : ""} ${bad ? "wrong" : ""}`}><span>{String.fromCharCode(65 + ai)}</span>{o}{ok && <Check size={20}/>}{bad && <X size={20}/>}</div>; })}</div>
    </div>)}
  </main></section>;
}

function SettingsScreen({ name, setName, teacher, setTeacher, sound, setSound, detail, setDetail, dark, setDark, reset, logout, go }: { name: string; setName: (v: string) => void; teacher: Teacher; setTeacher: (v: Teacher) => void; sound: boolean; setSound: (v: boolean) => void; detail: string; setDetail: (v: string) => void; dark: boolean; setDark: (v: boolean) => void; reset: () => void; logout: () => void; go: (s: Screen, direction?: BookDirection) => void }) {
  const [ask, setAsk] = useState<"reset" | "logout" | null>(null);
  const [draft, setDraft] = useState(name);
  return <section className="screen content-screen"><BackHeader title="Настройки" onBack={() => go("home", "back")} /><main className="content-body settings-body">
    <label className="onboarding-field">Имя<input value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => draft.trim() && draft.trim() !== name && setName(draft.trim())} /></label>
    <div className="setting-group"><label>Тема</label><div className="segmented">{[[false, "Светлая"], [true, "Тёмная"]].map(([v, l]) => <Button variant="bare" size="bare" key={String(v)} className={dark === v ? "active" : ""} onClick={() => setDark(v as boolean)}>{l as string}</Button>)}</div></div>
    <div className="setting-group"><label>Учитель</label><div className="teacher-picker">{(["yuni", "rei"] as Teacher[]).map((t) => <Button variant="bare" size="bare" key={t} className={teacher === t ? "active" : ""} onClick={() => setTeacher(t)}><img src={characterImages[t].happy} alt=""/><span>{teacherCopy[t].name}</span>{teacher === t && <Check className="tick"/>}</Button>)}</div></div>
    <div className="setting-group"><label>Как объяснять</label><div className="segmented vertical">{explanationOptions.map(([v, l]) => <Button variant="bare" size="bare" key={v} aria-pressed={detail === v} className={detail === v ? "active" : ""} onClick={() => setDetail(v)}>{l}{detail === v && <Check size={18}/>}</Button>)}</div></div>
    <div className="setting-row"><div><strong>Вибрация</strong><span>Лёгкий отклик на нажатия</span></div><Button variant="bare" size="bare" className={`switch ${sound ? "on" : ""}`} onClick={() => setSound(!sound)} role="switch" aria-checked={sound} aria-label="Переключить вибрацию"><i/></Button></div>
    <Button variant="danger" size="lg" onClick={() => setAsk("reset")}><RotateCcw size={19}/>Сбросить прогресс</Button>
    <Button variant="ghost" size="lg" onClick={() => setAsk("logout")}><LogOut size={19}/>Выйти из аккаунта</Button>
  </main>
  {ask === "reset" && <Sheet danger title="Сбросить прогресс?" text="История и оценки удалятся. Это нельзя отменить." ok="Сбросить" onOk={() => { reset(); setAsk(null); }} onCancel={() => setAsk(null)} />}
  {ask === "logout" && <Sheet danger title="Выйти из аккаунта?" text="Твой прогресс сохранён — войди снова, чтобы продолжить." ok="Выйти" onOk={() => { setAsk(null); logout(); }} onCancel={() => setAsk(null)} />}
  </section>;
}
