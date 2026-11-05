import { createFileRoute } from "@tanstack/react-router";
import { handleQuiz } from "@/lib/quiz.server";

export const Route = createFileRoute("/api/quiz")({
  server: { handlers: { POST: ({ request }) => handleQuiz(request) } },
});
