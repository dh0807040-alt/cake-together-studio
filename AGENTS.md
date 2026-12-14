<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Cake studio
- Keep the main studio at src/routes/index.tsx, UI in src/components/cake-studio.tsx, and validated editor models in src/lib/cake.ts so routing stays separate from editor state.
- Treat the photo and stick as one pointer-editable DOM object; use the same normalized 600-unit coordinates on mobile and desktop.
- Room RPCs verify unguessable membership tokens and enforce two active members transactionally; never expose membership rows or tokens through public table reads.
- Store photos privately in cake-toppers with per-request capability headers; never put image blobs in browser persistence.
- Broadcast only an empty change notification on room topics and refetch capability-authorized state; never broadcast private photo or nickname content.
- Load web fonts through root head links and apply them through the shared font token, keeping the studio and its controls typographically consistent.
- Keep pre-room photo selections in transient React state and consume them once after room creation; never discard a selected or dropped file when opening nickname entry.
