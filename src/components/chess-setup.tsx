import { ArrowLeft, Check, ChevronRight, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { characterImages, type Teacher } from "@/lib/characters";
import { CHESS_LEVELS, CHESS_STICKER_WINS, chessStickerEarned, type ChessProgress, type ChessLevelId, type ChessColor } from "@/lib/chess-progress";

export function PawnIcon() {
  return <svg width="28" height="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><circle cx="16" cy="7" r="4"/><path d="M11 13h10l-2 4 3 8H10l3-8zM8 25h16v4H8z" fill="currentColor" fillOpacity=".15"/></svg>;
}

export function ChessSetup({ teacher, progress, selected, color, onSelect, onColor, onBack }: {
  teacher: Teacher; progress: ChessProgress; selected: ChessLevelId | null; color: ChessColor;
  onSelect: (level: ChessLevelId | null) => void; onColor: (color: ChessColor) => void; onBack: () => void;
}) {
  const level = CHESS_LEVELS.find((l) => l.id === selected);
  return <section className="screen content-screen chess-setup">
    <header className="page-header"><Button variant="soft" size="icon" aria-label="Назад" onClick={onBack}><ArrowLeft/></Button><h1>Шахматы</h1><PawnIcon/></header>
    <main className="content-body chess-setup-body">
      <div className="chess-coach"><img src={characterImages[teacher].listen} alt={teacher === "yuni" ? "Юни" : "Рэй"}/><div className="card-bubble">{level ? "За какой стороной ты?" : "Каждая партия — новая история."}</div></div>
      <div className="chess-section-heading"><h2>{level ? "Твой цвет" : "Выбери соперника"}</h2>{!level && <span>6 уровней</span>}</div>
      {level ? <>
        <div className="chess-chosen"><img src={level.art} alt={level.sticker}/><div><h3>{level.name}</h3><span>{level.elo} Elo</span></div><Button variant="ghost" size="icon" aria-label="Изменить уровень" title="Изменить уровень" onClick={() => onSelect(null)}><ArrowLeft/></Button></div>
        <div className="chess-colors" role="group" aria-label="Цвет фигур">
          {([['white', 'Белые'], ['black', 'Чёрные'], ['random', 'Случайно']] as const).map(([value, label]) => <Button key={value} variant="bare" size="bare" className={`chess-color ${color === value ? 'active' : ''}`} aria-pressed={color === value} onClick={() => onColor(value)}>
            {value === 'random' ? <Shuffle size={28}/> : <span className={`chess-color-piece ${value}`}><PawnIcon/></span>}<span>{label}</span>{color === value && <Check className="chess-color-check" size={16}/>}</Button>)}
        </div>
      </> : <div className="chess-levels">{CHESS_LEVELS.map((item) => {
        const stats = progress[item.id]; const earned = chessStickerEarned(progress, item.id);
        return <Button key={item.id} variant="bare" size="bare" className="chess-level" onClick={() => onSelect(item.id)}>
          <img src={item.art} alt={item.sticker}/><div className="chess-level-copy"><div className="chess-level-heading"><h3>{item.name}</h3><span>{item.elo} Elo</span></div>
          <div className="chess-stat-line"><span><b>{stats.wins}</b> побед</span><span><b>{stats.losses}</b> поражений</span><span><b>{stats.draws}</b> ничьих</span></div>
          <progress value={Math.min(stats.wins, CHESS_STICKER_WINS)} max={CHESS_STICKER_WINS} aria-label={`Победы: ${item.name}`}/><span className="chess-sticker-caption">{earned ? 'Наклейка получена' : `${Math.min(stats.wins, CHESS_STICKER_WINS)}/${CHESS_STICKER_WINS} побед · ${item.sticker}`}</span></div><ChevronRight size={17}/>
        </Button>;
      })}</div>}
    </main>
  </section>;
}

export function ChessStickers({ progress }: { progress: ChessProgress }) {
  return <div className="badge-grid chess-sticker-grid">{CHESS_LEVELS.map((item) => {
    const earned = chessStickerEarned(progress, item.id);
    return <div key={item.id} className={`badge ${earned ? 'earned' : 'locked'}`}><div className="sticker-art"><img src={item.art} alt={item.sticker}/>{!earned && <span className="lock-mark">?</span>}</div><strong>{item.sticker}</strong><small>{earned ? 'Получено' : `${Math.min(progress[item.id].wins, CHESS_STICKER_WINS)}/10 побед · ${item.elo} Elo`}</small></div>;
  })}</div>;
}