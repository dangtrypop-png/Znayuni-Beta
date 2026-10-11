import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Onboarding } from "@/components/onboarding";
import type { Teacher } from "@/lib/characters";

afterEach(cleanup);
function setup() {
  const complete = vi.fn();
  function Harness() {
    const [teacher, setTeacher] = useState<Teacher>("yuni");
    const [detail, setDetail] = useState("steps");
    const [dark, setDark] = useState(false);
    return <Onboarding authed={false} teacher={teacher} setTeacher={setTeacher} detail={detail} setDetail={setDetail} dark={dark} setDark={setDark} onComplete={complete} />;
  }
  render(<Harness />);
  return complete;
}
function register() {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "demo@example.com" } });
  fireEvent.change(screen.getByLabelText("Пароль"), { target: { value: "demo-password" } });
  fireEvent.submit(screen.getByLabelText("Email").closest("form") as HTMLFormElement);
}
function identify() {
  fireEvent.change(screen.getByLabelText("Имя"), { target: { value: "Анна" } });
  fireEvent.click(screen.getByRole("button", { name: "Рэй" }));
  fireEvent.submit(screen.getByLabelText("Имя").closest("form") as HTMLFormElement);
}
describe("Interface-only onboarding", () => {
  it("requires email and password before name setup, without email-code confirmation", () => {
    const complete = setup();
    expect(screen.getByRole("button", { name: "Продолжить" })).toBeDisabled();
    register();
    expect(screen.getByLabelText("Имя")).toBeInTheDocument();
    expect(complete).not.toHaveBeenCalled();
  });
  it("requires a nonblank name before preferences", () => {
    setup(); register();
    fireEvent.change(screen.getByLabelText("Имя"), { target: { value: "   " } });
    expect(screen.getByRole("button", { name: "Продолжить" })).toBeDisabled();
    fireEvent.submit(screen.getByLabelText("Имя").closest("form") as HTMLFormElement);
    expect(screen.getByLabelText("Имя")).toBeInTheDocument();
  });
  it("offers exactly three explanation choices and completes with chosen mascot and dark theme", () => {
    const complete = setup(); register(); identify();
    const options = screen.getByRole("group", { name: "Как объяснять лучше?" });
    expect(options.querySelectorAll("button")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Коротко" }));
    fireEvent.click(screen.getByRole("button", { name: "Тёмная" }));
    fireEvent.click(screen.getByRole("button", { name: "На главную" }));
    expect(complete).toHaveBeenCalledWith({ email: "demo@example.com", name: "Анна", teacher: "rei", detail: "short", dark: true });
    expect(complete.mock.calls[0]?.[0]).not.toHaveProperty("password");
  });
});