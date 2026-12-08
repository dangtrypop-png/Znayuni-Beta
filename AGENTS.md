<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep the uploaded app as one mobile-first React experience with internal screen state; this preserves its existing navigation and learning flow.
- Define the paper-comic visual system in src/styles.css and expose controls through shared Button variants; this keeps every screen consistent.
- Keep onboarding and progress client-side and preserve the existing versioned localStorage state; no database-backed login is required for the prototype.
- Keep onboarding in a shared frontend component within the existing internal-screen experience; this makes the ordered setup flow independent of learning screens.
- Keep tutor prompts, gateway credentials and model calls in server-only modules behind the streaming tutor route; this prevents secret leakage and preserves the existing internal-screen chat.
- Use shared tutor validation and inline compressed image data for transport and local history; object URLs cannot survive reloads or be read by the model.
- Render tutor answers and input with AI Elements while retaining the existing transcript and attachment controls; this preserves working navigation and paper-comic styling.
- Keep tutor follow-up suggestions in a shared frontend control using the existing send flow without consuming drafts or pending photos; this preserves chat context and unsent work.
- Use the shared book-navigation hook for internal page turns, retain outgoing keyed pages only during transitions, and keep chat drafts/photos in App state; this prevents duplicate pages and lost unsent work.

- Keep the shared feedback helper haptic-only and retain the legacy preference key; shared buttons avoid duplicate reactions so existing handlers and saved settings remain compatible.

- Keep chess setup and sticker views in a shared internal-screen component with browser-safe chess catalog/progress helpers; persist per-level statistics and preferences in the existing versioned app state to avoid splitting navigation or storage.
- Use chess.js for rules and replayable SAN histories, lazy-load the single-threaded Stockfish WASM worker for chess games, and keep sessions in the existing App storage; this preserves legality, reloads, and mobile performance without server dependencies.
- Keep chess result accounting in a pure helper and guard each session against repeated recording; this keeps statistics and streaks consistent across re-renders.
- Keep daily goals and resolved learning errors in the versioned App state, with pure reward/resolution helpers; goal rewards must be granted once per calendar day and mistakes disappear only after a correct retry.
- Replay stable chess piece identities in a board overlay and keep timeline/practice positions separate from the saved game; animation, browsing and correction must never alter results or progress.
- Analyse every ply of both sides once after a game, persist per-move grades plus three personal key moments, and keep study/alternative positions separate from the saved game; explanations must derive from legal positions, not invented tactics.
- Request optional chess AI explanations only from the visible study control, validate the replay and recommendation server-side, stream through the Gateway SDK and cache completed notes per ply in the existing session; this avoids automatic paid calls and keeps secrets off the board.
