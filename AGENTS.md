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

- Serve uploaded sound clips through asset pointers and the shared sound helper; shared buttons play a tap only when their action did not already play a specific sound, preserving the global sound/reaction toggle.

- Keep chess setup and sticker views in a shared internal-screen component with browser-safe chess catalog/progress helpers; persist per-level statistics and preferences in the existing versioned app state to avoid splitting navigation or storage.
