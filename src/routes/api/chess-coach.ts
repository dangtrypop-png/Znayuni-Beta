import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/chess-coach")({
  server: { handlers: { POST: async ({ request }) => {
    const { handleChessCoach } = await import("@/lib/chess-coach.server");
    return handleChessCoach(request);
  } } },
});