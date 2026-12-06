import { useState } from "react";
import { ArrowLeft, Check, ChevronRight, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { characterImages, type Teacher } from "@/lib/characters";
import type { LearningMistake } from "@/lib/daily-learning";

export function LearningMistakes({ mistakes, teacher, initialId, onResolve, onExplain, onBack }: {
  mistakes: LearningMistake[]; teacher: Teacher; initialId: string | null;
  onResolve: (mistake: LearningMistake, answer: string) => void; onExplain: (mistake: LearningMistake) => void; onBack: () => void;
}) {
  const [active, setActive] = useState(initialId);
  const [picked, setPicked] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [fixed, setFixed] = useState<LearningMistake | null>(null);
  const mistake = fixed ?? mistakes.find((m) => m.id === active) ?? mistakes[0];
  function next() { setActive(null); setPicked(null); setChecked(false); setFixed(null); }
  return <section className="screen content-screen mistakes-screen">
    <header className="page-header"><Button variant="soft" size="icon" aria-label="Назад" onClick={onBack}><ArrowLeft/></Button><h1>Работа над ошибками</h1><BookOpen/></header>
    <main className="content-body">
      <div className="chess-coach"><img src={characterImages[teacher][fixed ? "happy" : "listen"]} alt="Учитель"/><div className="card-bubble pop">{fixed ? "Получилось! Ошибка больше не мешает." : mistake ? "Ошибаться можно. Давай попробуем ещё раз." : "Все ошибки разобраны. Отличная работа!"}</div></div>
      {mistake ? <><span className="eyebrow">{mistake.topic} · осталось {mistakes.length}</span><h2 className="mistake-question">{mistake.question}</h2>
        <div className="answers">{mistake.options.map((option, i) => <Button key={`${i}:${option}`} variant="bare" size="bare" disabled={checked} className={`answer ${picked === option ? "selected" : ""} ${checked && option === picked ? option === mistake.correct ? "correct" : "wrong" : ""}`} onClick={() => setPicked(option)}><span>{String.fromCharCode(65 + i)}</span>{option}{fixed && option === mistake.correct && <Check/>}</Button>)}</div>
        {checked && !fixed && <p className="feedback">Пока не сходится. Попробуй ещё или разберём с учителем.</p>}
        <div className="mistake-actions">
          <Button variant="primary" size="lg" disabled={picked === null} onClick={() => { if (fixed) { next(); return; } if (checked) { setChecked(false); setPicked(null); return; } if (picked === null) return; setChecked(true); if (picked === mistake.correct) { setFixed(mistake); onResolve(mistake, picked); } }}>{fixed ? "Следующая" : checked ? "Попробовать ещё" : "Проверить"}<ChevronRight/></Button>
          {!fixed && <Button variant="outline" onClick={() => onExplain(mistake)}>Разобрать с учителем</Button>}
          {!fixed && mistakes.length > 1 && <div className="mistake-list">{mistakes.map((m) => <Button key={m.id} variant="bare" size="bare" aria-pressed={mistake.id === m.id} className="mistake-list-item" onClick={() => { setActive(m.id); setPicked(null); setChecked(false); }}>{m.topic}<ChevronRight size={16}/></Button>)}</div>}
        </div></> : <Button variant="primary" size="lg" onClick={onBack}>На главную</Button>}
    </main>
  </section>;
}