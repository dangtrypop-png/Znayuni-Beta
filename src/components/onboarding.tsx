import { useState } from "react";
import { ArrowLeft, Check, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { characterImages, type Teacher } from "@/lib/characters";

export type DemoProfile = { email: string; name: string; teacher: Teacher; detail: string; dark: boolean };
export const explanationOptions = [["short", "Коротко"], ["detailed", "Подробно"], ["steps", "Шаг за шагом"]] as const;

export function Onboarding({ teacher, setTeacher, detail, setDetail, dark, setDark, onComplete }: {
  teacher: Teacher; setTeacher: (value: Teacher) => void; detail: string; setDetail: (value: string) => void;
  dark: boolean; setDark: (value: boolean) => void; onComplete: (profile: DemoProfile) => void;
}) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const titles = [mode === "signup" ? "Начнём знакомство" : "С возвращением!", "Как тебя зовут?", "Как тебе удобнее?"];

  function auth(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 6) { setError("Пароль — минимум 6 символов."); return; }
    setError("");
    setStep(1);
  }

  return <section className="screen content-screen onboarding-screen">
    <header className="page-header">
      {step === 2 ? <Button variant="soft" size="icon" aria-label="Назад" onClick={() => setStep(1)}><ArrowLeft /></Button> : <span />}
      <h1>Знаюни</h1><span className="onboarding-counter">{step + 1} / 3</span>
    </header>
    <main className="content-body onboarding-body">
      <div className="onboarding-intro"><span className="eyebrow">{step === 0 ? (mode === "signup" ? "Регистрация" : "Вход") : step === 1 ? "Знакомство" : "Твои предпочтения"}</span><h2>{titles[step]}</h2></div>
      {step === 0 && <>
        <div className="onboarding-mascots"><img src={characterImages.yuni.happy} alt="Юни" /><img src={characterImages.rei.happy} alt="Рэй" /></div>
        <form className="onboarding-form" onSubmit={auth}>
          <label className="onboarding-field">Email<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
          <label className="onboarding-field">Пароль<input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} required value={password} onChange={(event) => { setPassword(event.target.value); setError(""); }} placeholder="Минимум 6 символов" /></label>
          {error && <p className="onboarding-error" role="alert">{error}</p>}
          <Button type="submit" variant="primary" size="lg" className="onboarding-next" disabled={!email.trim() || password.length < 6}>{mode === "signup" ? "Продолжить" : "Войти"}<ChevronRight size={20} /></Button>
          <Button type="button" variant="link" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setError(""); }}>{mode === "signup" ? "Уже есть аккаунт? Войти" : "Нет аккаунта? Регистрация"}</Button>
        </form>
      </>}
      {step === 1 && <form className="onboarding-form" onSubmit={(event) => { event.preventDefault(); if (name.trim()) setStep(2); }}>
        <label className="onboarding-field">Имя<input autoComplete="given-name" required value={name} onChange={(event) => setName(event.target.value)} placeholder="Твоё имя" /></label>
        <div className="setting-group"><label id="mascot-label">Кто будет рядом?</label><div className="teacher-picker" role="group" aria-labelledby="mascot-label">{(["yuni", "rei"] as Teacher[]).map((value) => <Button type="button" variant="bare" size="bare" key={value} aria-pressed={teacher === value} className={teacher === value ? "active" : ""} onClick={() => setTeacher(value)}><img src={characterImages[value].happy} alt="" /><span>{value === "yuni" ? "Юни" : "Рэй"}</span>{teacher === value && <Check className="tick" />}</Button>)}</div></div>
        <Button type="submit" variant="primary" size="lg" className="onboarding-next" disabled={!name.trim()}>Продолжить<ChevronRight size={20} /></Button>
      </form>}
      {step === 2 && <div className="onboarding-form">
        <div className="setting-group"><label id="explanation-label">Как объяснять лучше?</label><div className="segmented vertical" role="group" aria-labelledby="explanation-label">{explanationOptions.map(([value, label]) => <Button variant="bare" size="bare" key={value} aria-pressed={detail === value} className={detail === value ? "active" : ""} onClick={() => setDetail(value)}>{label}{detail === value && <Check size={18} />}</Button>)}</div></div>
        <div className="setting-group"><label id="theme-label">Тема</label><div className="segmented" role="group" aria-labelledby="theme-label">{[[false, "Светлая"], [true, "Тёмная"]].map(([value, label]) => <Button variant="bare" size="bare" key={String(value)} aria-pressed={dark === value} className={dark === value ? "active" : ""} onClick={() => setDark(value === true)}>{label as string}</Button>)}</div></div>
        <img className="onboarding-companion" src={characterImages[teacher].wait} alt={teacher === "yuni" ? "Юни" : "Рэй"} />
        <Button variant="primary" size="lg" className="onboarding-next" onClick={() => onComplete({ email: email.trim(), name: name.trim(), teacher, detail, dark })}>На главную<ChevronRight size={20} /></Button>
      </div>}
    </main>
  </section>;
}
