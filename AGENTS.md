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
- Preserve the uploaded frontend's existing device-local demo behavior without adding backend integrations; this task changes presentation only.
