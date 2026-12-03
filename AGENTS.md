<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Homepage header + portfolio (ui service)

The homepage (`app/page.tsx` → `app/home-client.tsx`) no longer uses a centered card. It uses:

- **Rectangular sticky header** (`<header>`) containing:
  - JiffyCRM title + icon on the left
  - **Log in** shadcn `Button` linking to `/login`
  - **Dark/light mode toggle** built with the Vercel UI SDK `@ui-sdk/react` `Switch` (agent-readable)
- **Portfolio section** below the header — hero headline plus a 4-column shadcn `Card` grid (Enterprise SSO, Secure by design, Fast setup, Built for teams) to attract customers
- **Agent page snapshot** section at the bottom that calls `agent.snapshot()` (Vercel UI SDK `@ui-sdk/react/agent` bridge in `lib/agent.ts`) to read agent content from the page

## Libraries used together

- **shadcn** (`@components/ui/*`): `Button`, `Card`, `CardHeader`, `CardTitle`, `CardContent`, `CardDescription`, `Badge`
- **Vercel UI SDK** (`@ui-sdk/react`, `@ui-sdk/core`): `Switch` in `components/theme-toggle.tsx`; agent bridge `createAgent()` + `agent.snapshot()` in `lib/agent.ts`; `@ui-sdk/core/web.css` imported in `app/globals.css`

The page is split into a Server Component (`app/page.tsx`, exports `metadata`) and a Client Component (`app/home-client.tsx`, holds the agent snapshot logic) because Next.js requires `metadata` to be resolved on the server.
