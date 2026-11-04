import { useEffect, useRef, useState } from "react";

export type BookDirection = "forward" | "back";
export const PAGE_TURN_MS = 600;

export function useBookNavigation<T extends string>(initial: T) {
  const [screen, setScreen] = useState(initial);
  const [turn, setTurn] = useState<{ from: T; direction: BookDirection } | null>(null);
  const current = useRef(initial);
  const history = useRef<T[]>([]);
  const locked = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finish = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    locked.current = false;
    setTurn(null);
  };
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => { if (preference.matches) finish(); };
    preference.addEventListener("change", change);
    return () => {
      preference.removeEventListener("change", change);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function go(requested: T, direction: BookDirection = "forward") {
    if (locked.current) return;
    const next = direction === "back" ? history.current.at(-1) ?? requested : requested;
    if (next === current.current) return;
    if (direction === "back") history.current.pop();
    else history.current.push(current.current);
    const from = current.current;
    current.current = next;
    setScreen(next);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    locked.current = true;
    setTurn({ from, direction });
    timer.current = setTimeout(finish, PAGE_TURN_MS);
  }

  function reset() {
    finish();
    history.current = [];
    current.current = initial;
    setScreen(initial);
  }
  return { screen, turn, go, reset };
}