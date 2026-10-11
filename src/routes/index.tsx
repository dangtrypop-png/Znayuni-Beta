import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, ArrowUp, Check, ChevronRight, Flag, Flame, History, LogOut, MoreHorizontal, Paperclip, RotateCcw, Settings, Sparkles, Star, X, BookOpen, UserRound, TrendingUp } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Onboarding, explanationOptions, type DemoProfile } from "@/components/onboarding";
import { characterImages, type Mood, type Teacher } from "@/lib/characters";
import { BADGES, LEVEL_TITLES, badgeDone, emptyProgress, levelOf, levelProgress, type Badge, type Progress } from "@/lib/progress";
import { supabase } from "@/integrations/supabase/client";
import { awardStickers, completeExam, loadAnswers, loadState, resetProgress, updateProfile, type AnswerRow, type CloudState, type ExamRow, type ProfileRow } from "@/lib/cloud";
import { averageScore, daysWord, isoDay, weekMarks } from "@/lib/rules";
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

type Screen = "home" | "chat" | "quiz" | "result" | "streak" | "history" | "exam" | "settings" | "profile";
type Reward = { xp: number; score: number; streak: number; last: string; grew: boolean; up: boolean; level: number; badges: Badge[] };
type Message = { from: "user" | "teacher"; text: string; image?: string | undefined };

const questions = [
  { text: "Чему равно ½ + ½?", answers: ["¼", "1", "2"], correct: 1, hint: "Две половины составляют целое." },
  { text: "Сколько будет ¾ от 20?", answers: ["12", "15", "16"], correct: 1, hint: "Раздели 20 на 4 и умножь на 3." },
  { text: "Какая дробь равна 0,5?", answers: ["½", "⅓", "⅕"], correct: 0, hint: "Половина — это пять десятых." },
];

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

function detectSubject(t: string) {
  const s = t.toLowerCase();
  if (/дроб|числ|урав|матем|процент|алгебр|геометр/.test(s)) return "math";
  if (/физик|скорост|сил|энерг/.test(s)) return "physics";
  if (/англ|english|времен|present|past/.test(s)) return "english";
  return null;
}

function App() {
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [authReady, setAuthReady] = useState(false);
  const [cloud, setCloud] = useState<CloudState | null>(null);
  const [screen, setScreen] = useState<Screen>("home");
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
  const [saving, setSaving] = useState(false);
  const [sound, setSound] = useState(true);
  const [detail, setDetail] = useState("steps");
  const [dark, setDark] = useState(false);
  const [reward, setReward] = useState<Reward | null>(null);
  const [topic, setTopic] = useState("Новая тема");
  const [openExam, setOpenExam] = useState<ExamRow | null>(null);

  useEffect(() => {
    const apply = (id: string | null, mail: string) => { setUserId(id); setEmail(mail); if (!id) { setCloud(null); setMessages([]); setScreen("home"); } setAuthReady(true); };
    supabase.auth.getSession().then(({ data }) => apply(data.session?.user.id ?? null, data.session?.user.email ?? ""));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") apply(session?.user.id ?? null, session?.user.email ?? "");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function refresh(id = userId) {
    if (!id) return;
    const state = await loadState(id);
    setCloud(state);
    const p = state.profile;
    if (p.onboarding_done) { setTeacher(p.mascot as Teacher); setDetail(p.explain_style); setDark(p.theme === "dark"); if (p.selected_topic) setTopic(p.selected_topic); }
  }
  useEffect(() => { if (userId) refresh(userId).catch(console.error); }, [userId]);

  useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);
  useEffect(() => { setBubble(pick(teacherCopy[teacher].greetings)); setMood("wait"); }, [teacher]);

  const progress = useMemo(() => toProgress(cloud), [cloud]);
  const historyItems = cloud?.exams ?? [];
  const copy = teacherCopy[teacher];
  const level = levelOf(progress.xp);
  const avg = averageScore(historyItems.map((e) => e.score));
  const average = avg === null ? "—" : fmt(avg);
  const profile: DemoProfile | null = cloud?.profile.onboarding_done ? { email, name: cloud.profile.name, teacher, detail, dark } : null;

  const save = (patch: Partial<ProfileRow>) => { if (userId) { updateProfile(userId, patch); setCloud((c) => c && { ...c, profile: { ...c.profile, ...patch } }); } };
  const changeTeacher = (t: Teacher) => { setTeacher(t); if (profile) save({ mascot: t }); };
  const changeDetail = (d: string) => { setDetail(d); if (profile) save({ explain_style: d }); };
  const changeDark = (v: boolean) => { setDark(v); if (profile) save({ theme: v ? "dark" : "light" }); };

  const say = (text: string, m: Mood, back = 1600) => { setBubble(text); setMood(m); if (back) window.setTimeout(() => setMood("wait"), back); };
  function go(next: Screen) { setMenuOpen(false); setScreen(next); }
  async function logout() { setMenuOpen(false); await supabase.auth.signOut(); }

  function teacherReply(text: string, delay = 900) {
    setTyping(true);
    window.setTimeout(() => { setTyping(false); setMessages((o) => [...o, { from: "teacher", text }]); }, delay);
  }

  function send(text: string, image?: string) {
    const clean = text.trim();
    if (!clean && !image) return;
    setMessages((o) => [...o, { from: "user", text: clean || "Фото задания", image }]);
    const isAnswer = /^\s*-?\d+([.,]\d+)?\s*$/.test(clean) && messages.some((m) => m.text.includes("Задача"));
    if (isAnswer) {
      const ok = clean.replace(",", ".") === "15";
      if (ok) { setSolved((v) => v + 1); say("Верно! Ура!", "happy"); teacherReply("Верно! ¾ от 20 — это 15. Можешь начинать экзамен, флажок справа."); }
      else { say("Ой, не то…", "sad"); teacherReply("Почти. Подсказка: раздели 20 на 4, затем умножь на 3. Попробуй ещё раз."); }
      return;
    }
    const subject = image ? "math" : detectSubject(clean);
    if (!subject) { say("Хм-м?", "listen", 0); teacherReply("Не совсем понял предмет. Это математика, физика или английский?"); return; }
    if (!messages.length) { const t = clean || "Задание с фото"; setTopic(t); save({ selected_topic: t }); }
    say("Ясно!", "happy");
    teacherReply(`Отлично, разбираем «${clean || "задание с фото"}». Главная идея: дробь показывает, сколько частей целого мы взяли. ¾ — это три части из четырёх.`);
    window.setTimeout(() => teacherReply("Задача: сколько будет ¾ от 20? Напиши ответ числом.", 700), 1100);
  }

  function checkAnswer() {
    if (selected === null) return;
    setChecked(true);
    setPicks((p) => { const n = [...p]; n[questionIndex] = selected; return n; });
    if (selected === questions[questionIndex]?.correct) say("Точно!", "happy"); else say("Ой…", "sad");
  }
  async function nextQuestion() {
    if (questionIndex === questions.length - 1) {
      if (saving || !userId) return;
      const all = [...picks]; all[questionIndex] = selected;
      const answers = questions.map((q, i) => ({ question_text: q.text, options: q.answers, user_answer: all[i] != null ? q.answers[all[i]!] ?? null : null, correct_answer: q.answers[q.correct]! }));
      setSaving(true);
      try {
        const res = await completeExam(topic, teacher, answers, isoDay(new Date()));
        const state = await loadState(userId);
        const before = toProgress(cloud);
        const nextP = toProgress(state);
        const fresh = BADGES.filter((b) => !before.badges.includes(b.id) && badgeDone(b, nextP));
        await awardStickers(userId, fresh.map((b) => b.id));
        setCloud({ ...state, stickers: [...state.stickers, ...fresh.map((b) => b.id)] });
        setReward({ xp: res.xp, score: res.score, streak: res.streak, last: isoDay(new Date()), grew: res.streak_grew, up: res.level > res.level_before, level: res.level, badges: fresh });
        go("result");
      } catch (e) { console.error(e); say("Не удалось сохранить, попробуй ещё раз", "sad", 2500); }
      finally { setSaving(false); }
      return;
    }
    setQuestionIndex((v) => v + 1); setSelected(null); setChecked(false); setMood("wait");
  }

  if (!authReady || (userId && !cloud)) return <div className="app-shell"><div className="phone-frame"><section className="screen content-screen"><main className="content-body"><div className="empty-state"><Sparkles/><p>Открываем твою книгу…</p></div></main></section></div></div>;

  return (
    <div className="app-shell">
      <div className="phone-frame">
        {!profile ? <Onboarding key={userId ?? "anon"} authed={!!userId} initialName={cloud?.profile.name ?? ""} teacher={teacher} setTeacher={setTeacher} detail={detail} setDetail={setDetail} dark={dark} setDark={setDark}
          onComplete={(value) => { save({ name: value.name, mascot: value.teacher, explain_style: value.detail, theme: value.dark ? "dark" : "light", onboarding_done: true }); go("home"); }} /> : <>
        {screen === "home" && <Home teacher={teacher} mood={mood} bubble={bubble} name={copy.name} average={average} count={cloud?.studied ?? 0} level={level} streak={progress.streak} menuOpen={menuOpen} setMenuOpen={setMenuOpen}
          onTap={() => say(pick(copy.taps), "happy", 1200)}
          startTopic={() => { setMessages([]); setSolved(0); setTopic("Новая тема"); setBubble(pick(copy.greetings)); setMood("listen"); go("chat"); }} go={go} />}
        {screen === "chat" && <Chat teacher={teacher} mood={mood} setMood={setMood} bubble={bubble} setBubble={setBubble} messages={messages} typing={typing} solved={solved} send={send} go={go}
          early={() => { say("Рано!", "sad"); teacherReply("Рано, сначала разберём тему.", 400); }}
          startQuiz={() => { setQuestionIndex(0); setSelected(null); setChecked(false); setPicks([]); setMood("wait"); go("quiz"); }} />}
        {screen === "quiz" && <Quiz teacher={teacher} mood={mood} index={questionIndex} selected={selected} checked={checked} saving={saving} setSelected={setSelected} checkAnswer={checkAnswer} nextQuestion={nextQuestion} go={go} />}
        {screen === "result" && reward && <Result teacher={teacher} reward={reward} next={() => go("streak")} />}
        {screen === "streak" && reward && <StreakScreen teacher={teacher} reward={reward} next={() => go("home")} />}
        {screen === "history" && <HistoryScreen items={historyItems} average={average} go={go} open={(e) => { setOpenExam(e); go("exam"); }} />}
        {screen === "exam" && openExam && <ExamDetail exam={openExam} go={go} />}
        {screen === "profile" && <ProfileScreen profile={profile} progress={progress} items={historyItems} average={average} studied={cloud?.studied ?? 0} go={go} open={(e) => { setOpenExam(e); go("exam"); }} />}
        {screen === "settings" && <SettingsScreen name={profile.name} setName={(n) => save({ name: n })} teacher={teacher} setTeacher={changeTeacher} sound={sound} setSound={setSound} detail={detail} setDetail={changeDetail} dark={dark} setDark={changeDark} logout={logout} reset={async () => { if (userId) { await resetProgress(userId); await refresh(); } }} go={go} />}
        </>}
      </div>
    </div>
  );
}

function toProgress(c: CloudState | null): Progress {
  if (!c) return emptyProgress;
  const p = c.profile;
  return {
    xp: p.xp,
    byTeacher: { yuni: c.exams.filter((e) => e.mascot === "yuni").length, rei: c.exams.filter((e) => e.mascot === "rei").length },
    perfect: c.exams.filter((e) => e.correct_count === e.total_count).length,
    streak: p.streak_current, maxStreak: p.streak_best, last: p.last_active_date ?? "", badges: c.stickers,
  };
}

function Home({ teacher, mood, bubble, name, average, count, level, streak, menuOpen, setMenuOpen, onTap, startTopic, go }: { teacher: Teacher; mood: Mood; bubble: string; name: string; average: string; count: number; level: number; streak: number; menuOpen: boolean; setMenuOpen: (v: boolean) => void; onTap: () => void; startTopic: () => void; go: (s: Screen) => void }) {
  const [jump, setJump] = useState(0);
  return <section className="screen home-screen">
    <header className="topbar entrance">
      <Button variant="bare" size="bare" aria-label="Профиль" className={`lvl-avatar lvl-${level}`} onClick={() => go("profile")}>{name[0]}<em>{level}</em></Button>
      <div className="streak"><Flame size={16} fill="currentColor"/><strong>{streak}</strong><span>{streak === 1 ? "день" : streak < 5 ? "дня" : "дней"}</span></div>
      <div className="menu-wrap">
        <Button size="icon" variant="soft" aria-label="Открыть меню" onClick={() => setMenuOpen(!menuOpen)}><MoreHorizontal /></Button>
        {menuOpen && <><div className="menu-scrim" onClick={() => setMenuOpen(false)} /><div className="quick-menu">
          <Button variant="bare" size="bare" onClick={() => go("profile")}><UserRound size={18}/><span>Профиль</span><ChevronRight size={16}/></Button>
          <Button variant="bare" size="bare" onClick={() => go("history")}><History size={18}/><span>История</span><ChevronRight size={16}/></Button>
          <Button variant="bare" size="bare" onClick={() => go("settings")}><Settings size={18}/><span>Настройки</span><ChevronRight size={16}/></Button>
        </div></>}
      </div>
    </header>
    <div className="book-heading" translate="no"><span className="book-kicker">ТВОЯ ИСТОРИЯ ЗНАНИЙ</span><h1><span>Знаюни</span><span className="heading-star" aria-hidden="true">✳</span></h1></div>
    <main className="home-main">
      <div key={bubble} className="speech pop"><p>{bubble}</p><i /></div>
      <Button variant="bare" size="bare" className="character-stage" aria-label={`Потрогать ${name}`} onClick={() => { setJump((j) => j + 1); onTap(); }}>
        <div className="character-sketch" aria-hidden="true"><span>✧</span><span>✳</span><i/><b/></div>
        <img key={jump} className={`character ${jump ? "jump" : "breathing"}`} src={characterImages[teacher][mood]} alt={`${name}, ваш учитель`} draggable={false} />
      </Button>
    </main>
    <footer className="home-footer entrance entrance-two">
      <div className="chips">
        <Button variant="bare" size="bare" className="chip" onClick={() => go("history")}><BookOpen size={16}/><strong>{count}</strong><span>тем</span></Button>
        <Button variant="bare" size="bare" className="chip" onClick={() => go("history")}><Star size={16}/><strong>{average}</strong><span>оценка</span></Button>
      </div>
      <Button variant="primary" size="lg" className="w-full press" onClick={startTopic}>Новая тема <span className="cta-arrow"><ChevronRight size={20}/></span></Button>
      <div className="page-colophon"><span>ЮНИ И РЭЙ</span><span>01 / УЧИМСЯ</span></div>
    </footer>
  </section>;
}

function BackHeader({ title, onBack, action }: { title: string; onBack: () => void; action?: React.ReactNode }) {
  return <header className="page-header"><Button variant="soft" size="icon" onClick={onBack} aria-label="Назад"><ArrowLeft/></Button><h1>{title}</h1><div className="header-action">{action}</div></header>;
}

function Chat({ teacher, mood, setMood, bubble, setBubble, messages, typing, solved, send, go, early, startQuiz }: { teacher: Teacher; mood: Mood; setMood: (m: Mood) => void; bubble: string; setBubble: (s: string) => void; messages: Message[]; typing: boolean; solved: number; send: (t: string, img?: string) => void; go: (s: Screen) => void; early: () => void; startQuiz: () => void }) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<string>();
  const [shake, setShake] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const feed = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const ready = solved > 0;

  useEffect(() => { feed.current?.scrollTo({ top: feed.current.scrollHeight, behavior: "smooth" }); }, [messages, typing]);
  useEffect(() => {
    const t = window.setTimeout(() => { const i = pick(idle); setMood(i.mood); setBubble(i.text); }, 9000);
    return () => window.clearTimeout(t);
  }, [messages, text, setMood, setBubble]);

  function submit(t = text) { send(t, image); setText(""); setImage(undefined); }

  return <section className={`screen chat-screen tone-${teacher}`}>
    <BackHeader title={teacherCopy[teacher].name} onBack={() => go("home")} />
    <div className="teacher-card">
      <img src={characterImages[teacher][mood]} alt="Учитель" />
      <div key={bubble} className="card-bubble pop">{bubble}</div>
    </div>
    <div className="messages" ref={feed}>
      {!messages.length && <div className="empty-chips">{examples.map((e, i) => <Button variant="bare" size="bare" key={e} className="chip entrance" style={{ animationDelay: `${i * 60}ms` }} onClick={() => submit(e)}>{e}</Button>)}</div>}
      {messages.map((m, i) => {
        const first = m.from === "teacher" && messages[i - 1]?.from !== "teacher";
        return <div key={i} className={`row ${m.from}`}>
          {m.from === "teacher" && (first ? <img className="mini-avatar" src={characterImages[teacher].happy} alt="" /> : <span className="mini-avatar" />)}
          <div className={`message ${m.from}`}>{m.image && <img className="msg-img" src={m.image} alt="Фото задания" />}{m.text}</div>
        </div>;
      })}
      {typing && <div className="row teacher"><img className="mini-avatar" src={characterImages[teacher].happy} alt="" /><div className="message teacher typing"><i/><i/><i/></div></div>}
    </div>
    <div className="composer-wrap">
      {image && <div className="attach-preview pop"><img src={image} alt="Превью" /><Button variant="bare" size="bare" onClick={() => setImage(undefined)} aria-label="Убрать фото"><X size={14}/></Button></div>}
      <form className="composer" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setImage(URL.createObjectURL(f)); e.target.value = ""; }} />
        <Button variant="bare" size="bare" type="button" className="round-btn" aria-label="Прикрепить фото" onClick={() => file.current?.click()}><Paperclip size={19}/></Button>
        <div className="field">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Сообщение" aria-label="Сообщение" />
          {(text.trim() || image) && <Button variant="bare" size="bare" type="submit" className="send pop" aria-label="Отправить"><ArrowUp size={18}/></Button>}
        </div>
        <Button variant="bare" size="bare" type="button" key={shake} className={`round-btn exam ${ready ? "ready" : ""} ${shake ? "shake" : ""}`} aria-label="Начать экзамен"
          onClick={() => { if (ready) setConfirm(true); else { setShake((s) => s + 1); early(); } }}><Flag size={18}/></Button>
      </form>
    </div>
    {confirm && <Sheet title="Начать экзамен?" text="Три вопроса по теме. Подсказок не будет." ok="Начать" onOk={() => { setConfirm(false); startQuiz(); }} onCancel={() => setConfirm(false)} />}
  </section>;
}

function Sheet({ title, text, ok, danger, onOk, onCancel }: { title: string; text: string; ok: string; danger?: boolean; onOk: () => void; onCancel: () => void }) {
  return <div className="sheet-scrim" onClick={onCancel}><div className="sheet" onClick={(e) => e.stopPropagation()}>
    <i className="grabber" /><h2>{title}</h2><p>{text}</p>
    <Button variant={danger ? "danger" : "primary"} size="lg" className="w-full" onClick={onOk}>{ok}</Button>
    <Button variant="ghost" size="lg" className="w-full" onClick={onCancel}>Отмена</Button>
  </div></div>;
}

function Quiz({ teacher, mood, index, selected, checked, saving, setSelected, checkAnswer, nextQuestion, go }: { teacher: Teacher; mood: Mood; index: number; selected: number | null; checked: boolean; saving: boolean; setSelected: (v: number) => void; checkAnswer: () => void; nextQuestion: () => void; go: (s: Screen) => void }) {
  const question = questions[index];
  if (!question) return null;
  return <section className="screen quiz-screen">
    <div className="quiz-top"><Button size="icon" variant="ghost" onClick={() => go("chat")} aria-label="Закрыть"><X/></Button><div className="progress"><i style={{ width: `${((index + 1) / questions.length) * 100}%` }}/></div><span>{index + 1}/{questions.length}</span></div>
    <div className="quiz-character"><img src={characterImages[teacher][mood]} alt="Учитель" /></div>
    <main key={index} className="quiz-body screen"><span className="eyebrow">Экзамен</span><h1>{question.text}</h1><div className="answers">
      {question.answers.map((answer, ai) => {
        const ok = checked && ai === question.correct;
        const bad = checked && selected === ai && !ok;
        return <Button variant="bare" size="bare" key={answer} className={`answer ${selected === ai ? "selected" : ""} ${ok ? "correct" : ""} ${bad ? "wrong shake" : ""}`} onClick={() => !checked && setSelected(ai)}><span>{String.fromCharCode(65 + ai)}</span>{answer}{ok && <Check size={20}/>}</Button>;
      })}
    </div>{checked && <div className="feedback entrance"><strong>{selected === question.correct ? "Точно!" : "Почти."}</strong><span>{question.hint}</span></div>}</main>
    <footer className="sticky-action"><Button variant="primary" size="lg" className="w-full press" disabled={selected === null || saving} onClick={checked ? nextQuestion : checkAnswer}>{saving ? "Сохраняем…" : checked ? (index === questions.length - 1 ? "Результат" : "Дальше") : "Проверить"}</Button></footer>
  </section>;
}

function Result({ teacher, reward, next }: { teacher: Teacher; reward: Reward; next: () => void }) {
  const good = reward.score >= 4;
  return <section className="screen result-screen celebrate"><div className="result-burst"><Star/><Star/><Sparkles/></div>
    <img className="result-character celebrate-mascot" src={characterImages[teacher][reward.score >= 3 ? "happy" : "sad"]} alt="Результат"/>
    <span className="eyebrow">Тема завершена</span><h1>{good ? "Вот это мощно!" : reward.score === 3 ? "Хороший шаг!" : "Уже ближе"}</h1>
    <div className="result-stats">
      <div className="result-stat reveal" style={{ animationDelay: "500ms" }}><Sparkles size={20}/><strong>+{reward.xp}</strong><span>XP</span></div>
      <div className="result-stat reveal" style={{ animationDelay: "900ms" }}><Star size={20}/><strong>{reward.score}</strong><span>оценка</span></div>
    </div>
    <div className="result-actions"><Button variant="primary" size="lg" className="w-full press" onClick={next}>Дальше <ChevronRight size={20}/></Button></div></section>;
}

function StreakScreen({ teacher, reward, next }: { teacher: Teacher; reward: Reward; next: () => void }) {
  const marks = weekMarks(isoDay(new Date()), reward.last, reward.streak);
  return <section className="screen result-screen streak-screen">
    <div className="streak-scene"><img className="streak-mascot celebrate-mascot" src={characterImages[teacher].happy} alt=""/><div className="paper-flame" aria-hidden="true"><Flame fill="currentColor"/></div></div>
    <div className="streak-count reveal" style={{ animationDelay: "400ms" }}><strong>{reward.streak}</strong><span>{daysWord(reward.streak)} подряд</span></div>
    <p>{reward.grew ? "Огонёк разгорелся! Возвращайся завтра." : "Сегодня огонёк уже горит — так держать!"}</p>
    <div className="week-row">{marks.map((m, i) => <div key={m.label} className={`week-day reveal ${m.done ? "done" : ""} ${m.today ? "today" : ""}`} style={{ animationDelay: `${700 + i * 80}ms` }}><i>{m.done ? <Flame size={16} fill="currentColor"/> : null}</i><span>{m.label}</span></div>)}</div>
    <div className="result-actions"><Button variant="primary" size="lg" className="w-full press" onClick={next}>На главную</Button></div></section>;
}

const dateOf = (s: string) => new Date(s).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });

function ExamRowView({ e, i, open }: { e: ExamRow; i: number; open: (e: ExamRow) => void }) {
  return <Button variant="bare" size="bare" className="history-row entrance" style={{ animationDelay: `${i * 50}ms` }} onClick={() => open(e)}><div className="history-icon"><Check/></div><div><strong>{e.topic_name}</strong><span>{dateOf(e.created_at)}</span></div><b>{e.score}</b></Button>;
}

function ProfileScreen({ profile, progress, items, average, studied, go, open }: { profile: DemoProfile; progress: Progress; items: ExamRow[]; average: string; studied: number; go: (s: Screen) => void; open: (e: ExamRow) => void }) {
  const { lvl, pct, left } = levelProgress(progress.xp);
  const earned = BADGES.filter((b) => progress.badges.includes(b.id)).length;
  return <section className="screen content-screen notebook-screen"><BackHeader title="Мой блокнот" onBack={() => go("home")} /><main className={`content-body notebook lvl-${lvl}`}>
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
    <div className="pencil-title"><h3>История экзаменов</h3><span>{items.length} записей</span></div>
    <div className="history-paper">{items.length ? items.slice(0, 5).map((e, i) => <ExamRowView key={e.id} e={e} i={i} open={open}/>) : <div className="empty-state"><Sparkles/><p>Здесь появится твоя первая запись после темы.</p></div>}</div>
    <div className="pencil-title sticker-title"><h3>Коллекция наклеек</h3><span>{earned}/{BADGES.length}</span></div>
    <div className="badge-grid">{BADGES.map((b, i) => { const done = progress.badges.includes(b.id); const [v, g] = b.goal(progress); return <div key={b.id} className={`badge sticker-${i + 1} ${done ? "earned" : "locked"}`} style={{ animationDelay: `${i * 40}ms` }}><div className="sticker-art"><img src={badgeArt[b.id]} alt={b.name}/>{!done && <span className="lock-mark">?</span>}</div><strong>{b.name}</strong><small>{done ? "Получено" : `${Math.min(v, g)}/${g} · ${b.desc}`}</small></div>; })}</div>
  </main></section>;
}

function HistoryScreen({ items, average, go, open }: { items: ExamRow[]; average: string; go: (s: Screen) => void; open: (e: ExamRow) => void }) {
  return <section className="screen content-screen"><BackHeader title="История" onBack={() => go("home")} action={<div className="mini-score"><Star size={15} fill="currentColor"/>{average}</div>}/><main className="content-body"><div className="section-title"><h3>Экзамены</h3><span>{items.length}</span></div>{items.length ? items.map((e, i) => <ExamRowView key={e.id} e={e} i={i} open={open}/>) : <div className="empty-state"><Sparkles/><p>Заверши первую тему, и здесь появится твой прогресс.</p></div>}</main></section>;
}

function ExamDetail({ exam, go }: { exam: ExamRow; go: (s: Screen) => void }) {
  const [rows, setRows] = useState<AnswerRow[] | null>(null);
  useEffect(() => { loadAnswers(exam.id).then(setRows).catch(() => setRows([])); }, [exam.id]);
  return <section className="screen content-screen"><BackHeader title={exam.topic_name} onBack={() => go("history")} action={<div className="mini-score"><Star size={15} fill="currentColor"/>{exam.score}</div>}/><main className="content-body">
    <span className="eyebrow">{dateOf(exam.created_at)} · {exam.correct_count} из {exam.total_count}</span>
    {!rows ? <div className="empty-state"><p>Загружаем…</p></div> : rows.map((r, i) => <div key={r.id} className="exam-question entrance" style={{ animationDelay: `${i * 60}ms` }}>
      <h3>{r.question_text}</h3><div className="answers">{(r.options as string[]).map((o, ai) => { const ok = o === r.correct_answer; const bad = o === r.user_answer && !ok; return <div key={o} className={`answer ${ok ? "correct" : ""} ${bad ? "wrong" : ""}`}><span>{String.fromCharCode(65 + ai)}</span>{o}{ok && <Check size={20}/>}{bad && <X size={20}/>}</div>; })}</div>
    </div>)}
  </main></section>;
}

function SettingsScreen({ name, setName, teacher, setTeacher, sound, setSound, detail, setDetail, dark, setDark, reset, logout, go }: { name: string; setName: (v: string) => void; teacher: Teacher; setTeacher: (v: Teacher) => void; sound: boolean; setSound: (v: boolean) => void; detail: string; setDetail: (v: string) => void; dark: boolean; setDark: (v: boolean) => void; reset: () => void; logout: () => void; go: (s: Screen) => void }) {
  const [ask, setAsk] = useState<"reset" | "logout" | null>(null);
  const [draft, setDraft] = useState(name);
  return <section className="screen content-screen"><BackHeader title="Настройки" onBack={() => go("home")} /><main className="content-body settings-body">
    <label className="onboarding-field">Имя<input value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => draft.trim() && draft.trim() !== name && setName(draft.trim())} /></label>
    <div className="setting-group"><label>Тема</label><div className="segmented">{[[false, "Светлая"], [true, "Тёмная"]].map(([v, l]) => <Button variant="bare" size="bare" key={String(v)} className={dark === v ? "active" : ""} onClick={() => setDark(v as boolean)}>{l as string}</Button>)}</div></div>
    <div className="setting-group"><label>Учитель</label><div className="teacher-picker">{(["yuni", "rei"] as Teacher[]).map((t) => <Button variant="bare" size="bare" key={t} className={teacher === t ? "active" : ""} onClick={() => setTeacher(t)}><img src={characterImages[t].happy} alt=""/><span>{teacherCopy[t].name}</span>{teacher === t && <Check className="tick"/>}</Button>)}</div></div>
    <div className="setting-group"><label>Как объяснять</label><div className="segmented vertical">{explanationOptions.map(([v, l]) => <Button variant="bare" size="bare" key={v} aria-pressed={detail === v} className={detail === v ? "active" : ""} onClick={() => setDetail(v)}>{l}{detail === v && <Check size={18}/>}</Button>)}</div></div>
    <div className="setting-row"><div><strong>Звуки и реакции</strong><span>Делают занятия живее</span></div><Button variant="bare" size="bare" className={`switch ${sound ? "on" : ""}`} onClick={() => setSound(!sound)} aria-label="Переключить звук"><i/></Button></div>
    <Button variant="danger" size="lg" onClick={() => setAsk("reset")}><RotateCcw size={19}/>Сбросить прогресс</Button>
    <Button variant="ghost" size="lg" onClick={() => setAsk("logout")}><LogOut size={19}/>Выйти из аккаунта</Button>
  </main>
  {ask === "reset" && <Sheet danger title="Сбросить прогресс?" text="История и оценки удалятся. Это нельзя отменить." ok="Сбросить" onOk={() => { reset(); setAsk(null); }} onCancel={() => setAsk(null)} />}
  {ask === "logout" && <Sheet danger title="Выйти из аккаунта?" text="Твой прогресс сохранён — войди снова, чтобы продолжить." ok="Выйти" onOk={() => { setAsk(null); logout(); }} onCancel={() => setAsk(null)} />}
  </section>;
}
