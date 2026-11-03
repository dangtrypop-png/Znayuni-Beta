import { useEffect, useRef, useState } from "react";
import { Plus, StickyNote } from "lucide-react";
import { Button } from "@/components/ui/button";

type Note = { id: string; text: string };
const KEY = "znayuni-notes-v1";
const COLORS = ["note-yellow", "note-mint", "note-pink", "note-sky", "note-lilac"];

export function NotesStack() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [phase, setPhase] = useState<"in" | "out" | "up" | "back">("in");
  const [dy, setDy] = useState(0);
  const [ask, setAsk] = useState(false);
  const [picked, setPicked] = useState("");
  const start = useRef<number | null>(null);

  useEffect(() => { try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); if (Array.isArray(v)) setNotes(v.filter((n) => n && typeof n.text === "string")); } catch { /* empty */ } }, []);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(notes.filter((n) => n.text.trim()))); } catch { /* full */ } }, [notes]);
  useEffect(() => {
    const on = () => { const s = window.getSelection(); const t = s?.toString().trim() || ""; const inChat = s?.anchorNode?.parentElement?.closest(".messages"); setPicked(inChat && t ? t.slice(0, 600) : ""); };
    document.addEventListener("selectionchange", on);
    return () => document.removeEventListener("selectionchange", on);
  }, []);

  const filled = notes.filter((n) => n.text.trim());
  const stack = [...filled, { id: "new", text: "" }];
  const current = notes.find((n) => n.id === openId);
  const idx = Math.max(0, notes.findIndex((n) => n.id === openId));

  function open(id: string, text = "") {
    let target = id;
    if (id === "new") { target = `n${Date.now()}`; setNotes((p) => [...p.filter((n) => n.text.trim()), { id: target, text }]); }
    setPhase("in"); setDy(0); setOpenId(target);
  }
  function close() { setPhase("out"); window.setTimeout(() => { setOpenId(null); setNotes((p) => p.filter((n) => n.text.trim())); }, 380); }
  function edit(text: string) { setNotes((p) => p.map((n) => (n.id === openId ? { ...n, text } : n))); }
  function end() {
    if (start.current === null) return;
    start.current = null;
    if (dy > 90) close();
    else if (dy < -90) { setPhase("up"); setAsk(true); }
    setDy(0);
  }
  function remove() { setAsk(false); setNotes((p) => p.filter((n) => n.id !== openId)); setOpenId(null); }
  function keep() { setAsk(false); setPhase("back"); }

  return <>
    <div className="notes-side" aria-label="Заметки">
      {stack.map((n, i) => <Button key={n.id} variant="bare" size="bare" type="button"
        className={`note-tab ${COLORS[i % COLORS.length]} ${n.id === "new" ? "empty" : ""}`}
        style={{ ["--i" as string]: i, ["--r" as string]: `${((i * 37) % 9) - 4}deg` }}
        aria-label={n.id === "new" ? "Новая заметка" : `Заметка ${i + 1}`} onClick={() => open(n.id)}>
        {n.id === "new" ? <Plus size={14} /> : <span>{n.text.slice(0, 18)}</span>}
      </Button>)}
    </div>
    {picked && !openId && <Button variant="bare" size="bare" type="button" className="note-pick chip" onMouseDown={(e) => e.preventDefault()} onClick={() => { open("new", picked); window.getSelection()?.removeAllRanges(); }}><StickyNote size={15} /> В заметку</Button>}
    {current && <div className="note-layer" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className={`note-sheet ${COLORS[idx % COLORS.length]} note-${phase}`}
        style={dy ? { transform: `translateY(${dy}px) rotate(${dy / 40}deg)`, transition: "none" } : undefined}
        onPointerDown={(e) => { if ((e.target as HTMLElement).closest("textarea,button")) return; start.current = e.clientY; }}
        onPointerMove={(e) => { if (start.current !== null) setDy(e.clientY - start.current); }}
        onPointerUp={end} onPointerCancel={end}>
        <i className="note-tape" />
        <textarea autoFocus={false} value={current.text} onChange={(e) => edit(e.target.value)} placeholder="Запиши правило, формулу…" maxLength={2000} />
        <div className="note-foot">
          <span>↓ убрать · ↑ удалить</span>
          {current.text.trim() && <Button variant="bare" size="bare" type="button" className="round-btn" aria-label="Новая заметка" onClick={() => open("new")}><Plus size={18} /></Button>}
        </div>
      </div>
      {ask && <div className="note-ask paper-card pop">
        <p>Удалить заметку?</p>
        <div><Button variant="bare" size="bare" type="button" className="chip" onClick={keep}>Отмена</Button><Button variant="bare" size="bare" type="button" className="chip danger" onClick={remove}>Удалить</Button></div>
      </div>}
    </div>}
  </>;
}
