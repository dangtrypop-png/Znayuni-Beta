import { ArrowLeft, BookOpen, Check, Play, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { characterImages, type Teacher } from "@/lib/characters";
import { CHESS_LEVELS, CHESS_STICKER_WINS, chessStickerEarned, type ChessProgress, type ChessLevelId, type ChessColor } from "@/lib/chess-progress";

export function PawnIcon() {
  return <svg width="28" height="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><circle cx="16" cy="7" r="4"/><path d="M11 13h10l-2 4 3 8H10l3-8zM8 25h16v4H8z" fill="currentColor" fillOpacity=".15"/></svg>;
}

export function ChessSetup({ teacher, progress, selected, color, onSelect, onColor, onBack, onStart, onResume, onStudy }: {
  teacher: Teacher; progress: ChessProgress; selected: ChessLevelId | null; color: ChessColor;
  onSelect: (level: ChessLevelId | null) => void; onColor: (color: ChessColor) => void; onBack: () => void; onStart: () => void; onResume?: () => void; onStudy?: () => void;
}) {
  const level = CHESS_LEVELS.find((l) => l.id === selected) ?? CHESS_LEVELS[0];
  const stats = progress[level.id];
  return <section className="screen content-screen chess-setup">
    <header className="page-header"><Button variant="soft" size="icon" aria-label="Назад" onClick={onBack}><ArrowLeft/></Button><h1>Шахматы</h1><PawnIcon/></header>
    <main className="content-body chess-setup-body">
      <div className="chess-coach"><img src={characterImages[teacher].happy} alt={teacher === "yuni" ? "Юни" : "Рэй"}/><div className="card-bubble">Не спеши. Выберем соперника по силам?</div></div>
      {onResume && <Button variant="outline" className="chess-resume" onClick={onResume}><Play size={18}/>Продолжить партию</Button>}
      {onStudy && <Button variant="outline" className="chess-resume" onClick={onStudy}><BookOpen size={18}/>Разобрать последнюю партию</Button>}
      <div className="chess-section-heading"><h2>Соперник</h2><span>{level.elo} Elo</span></div>
      <div className="chess-level-grid" role="radiogroup" aria-label="Уровень соперника">{CHESS_LEVELS.map((item) => {
        const wins = Math.min(progress[item.id].wins, CHESS_STICKER_WINS); const earned = chessStickerEarned(progress, item.id);
        return <Button key={item.id} variant="bare" size="bare" role="radio" title={`${item.name}, ${item.elo} Elo`} aria-checked={level.id === item.id} className={`chess-level-tile ${level.id === item.id ? "active" : ""} ${earned ? "earned" : ""}`} onClick={() => onSelect(item.id)}>
          <img src={item.art} alt=""/><strong>{item.sticker}</strong><span>{item.elo}</span><small className="chess-level-name">{item.name}</small><i style={{ ["--fill" as string]: `${wins * 10}%` }} aria-label={`${wins} из ${CHESS_STICKER_WINS} побед`}/>
          {level.id === item.id && <Check className="chess-tile-check" size={15}/>}
        </Button>;
      })}</div>
      <div className="chess-level-note"><b>{level.name} · {level.elo} Elo</b><span>{stats.wins} побед · {stats.losses} поражений · {stats.draws} ничьих</span><span>{chessStickerEarned(progress, level.id) ? "Наклейка уже в блокноте" : `${Math.min(stats.wins, CHESS_STICKER_WINS)}/${CHESS_STICKER_WINS} побед до наклейки «${level.sticker}»`}</span></div>
      <div className="chess-section-heading"><h2>Твои фигуры</h2></div>
      <div className="chess-colors" role="radiogroup" aria-label="Цвет фигур">
        {([['white', 'Белые'], ['black', 'Чёрные'], ['random', 'Случайно']] as const).map(([value, label]) => <Button key={value} variant="bare" size="bare" role="radio" className={`chess-color ${color === value ? 'active' : ''}`} aria-checked={color === value} onClick={() => onColor(value)}>
          {value === 'random' ? <Shuffle size={22}/> : <span className={`chess-color-piece ${value}`}><PawnIcon/></span>}<span>{label}</span></Button>)}
      </div>
      <Button variant="primary" size="lg" className="chess-start" onClick={onStart}>{onResume ? "Новая партия" : "Играть"}<Play size={20}/></Button>
    </main>
  </section>;
}

export function ChessStickers({ progress }: { progress: ChessProgress }) {
  return <div className="badge-grid chess-sticker-grid">{CHESS_LEVELS.map((item) => {
    const earned = chessStickerEarned(progress, item.id);
    return <div key={item.id} className={`badge ${earned ? 'earned' : 'locked'}`}><div className="sticker-art"><img src={item.art} alt={item.sticker}/>{!earned && <span className="lock-mark">?</span>}</div><strong>{item.sticker}</strong><small>{earned ? 'Получено' : `${Math.min(progress[item.id].wins, CHESS_STICKER_WINS)}/10 побед · ${item.elo} Elo`}</small></div>;
  })}</div>;
}