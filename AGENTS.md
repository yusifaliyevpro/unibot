# UniBot

WhatsApp bot for a university class group (AzTU): schedules, lesson reminders, AI replies, stickers, PDF conversion and a quiz game. NestJS app, deployed with Docker on a VPS.

## Commands

- `pnpm dev` — run locally (scan the WhatsApp QR printed in the terminal)
- `pnpm test` — Vitest, single run. Use `pnpm vitest run <file>` while working; never start watch mode.
- `pnpm check` — the final verification (greenly: tsc, oxfmt, oxlint, vitest, build). Run `pnpm fmt` first.
- `pnpm prisma contract emit` — regenerate `src/prisma/contract.json` / `contract.d.ts` from `prisma/contract.prisma`
- `pnpm prisma migration plan --name <change>` — write a migration under `prisma/migrations/app/` from the emitted contract (offline; review its SQL)
- `pnpm prisma db migrate` — apply pending migrations (touches the real Neon DB, ask first)
- `pnpm prisma migration status` — show which migrations the database has applied

## Development workflow (test driven)

- **Bug or regression reported:** first write a test that reproduces it and run it to confirm it **fails**. Then fix the source code and confirm the test **passes**. Never adjust the test to match the buggy behaviour.
- **New feature requested:** implement the feature first, then write tests covering it (happy path and edge cases).
- Finish every task with `pnpm fmt` and `pnpm check`.

## Architecture

- `src/lib/whatsapp.ts` — the only file that knows Baileys. A whatsapp-web.js style wrapper (`Client`, `Chat`, `GroupChat`, `Message`, `MessageMedia`, `MessageTypes`) that the rest of the code uses. Keep Baileys details inside it.
- `src/modules/bot/client.ts` — the shared `Client` singleton.
- `src/modules/bot/bot.service.ts` — routes incoming messages to handlers/services and runs the cron jobs (door-number reminders, daily schedule post).
- `src/modules/bot/handlers/` — ai (OpenRouter via AI SDK, with schedule tools), crons, help, pdf (Adobe PDF Services), status, sticker, quote.
- `src/modules/{schedule,calendar,game}/` — schedule texts, Google Calendar access, the 3sual quiz game (Prisma `GameSession`).
- `src/lib/constants.ts` — env derived ids, and the semester config: `SHIFT` (`SHIFTS.morning` / `SHIFTS.afternoon`) `SCHOOL_DAYS` (5 = Mon–Fri, 4 = Mon–Thu) and `UPPER_WEEKS` (`"odd"` / `"even"` ISO weeks). All cron times and calendar windows derive from these.
- `src/lib/utils.ts` — `commands` and `getCommand()` (whole-word command matching), `cleanPrompt()`, date helpers.
- `deprecated/` — retired features, excluded from tsc, lint and build. Don't import from it.

## Conventions and gotchas

- **User ids are LIDs** (`…@lid`); a phone number jid (`…@s.whatsapp.net`) is only a fallback. Phone numbers from `.env` (`UNIBOT_PHONE_NUMBER`, `BOT_OWNER_PHONE_NUMBER`) must be compared via `await client.getLid(...)`. Groups are `…@g.us`.
  - **Bot owner ≠ group owner:** `BOT_OWNER_PHONE_NUMBER` / `BotOwnerID` is the developer's own number; `/echo`, `/confirm`, `/status`, `/crons` and private `/unibot` are for them only. A participant's `isSuperAdmin` is WhatsApp's group owner, unrelated.
- **Only live messages are handled.** History sync is off and messages older than the connection are ignored. The in-memory message store is bounded (20 messages per chat, 100 chats).
- **Commands:** add new ones to `commands` in `utils.ts`; retired ones are commented out there, not deleted. Keep the help boxes (`src/lib/messages.ts`) and the AI command list (`ai.handler.ts`) in sync.
- **Buttons and lists:** pass `buttons` or `list` (not both) in `MessageSendOptions`. Ids are commands: a tap arrives as a normal message whose `body` is the id, so `getCommand()` routes it. A tap also quotes the menu message, so don't offer reply-based commands (`/pdf`, `/s`) there. Old buttons stay tappable, so game buttons carry the session id and question index.
- **Game:** messages are handled concurrently, so advancing or ending a game goes through a conditional `updateMany` (first message wins). `GameService` keeps active games in memory; restart the bot after editing `GameSession` rows by hand.
- **Prisma 8:** the contract is `prisma/contract.prisma` and migrations live in `prisma/migrations/`; after changing the contract run `pnpm prisma contract emit` and commit the emitted `src/prisma/contract.json` and `contract.d.ts` (there is no `prisma generate`). The shared client is `db` in `src/prisma/db.ts`; queries are plain helpers in `src/prisma/*.ts`, exposed through `PrismaService`. Prisma 8 has no `{ increment }`: pin the old value in the filter and write the new one (see `claimQuestion`). Schema changes always go through migrations (`pnpm prisma contract emit`, `pnpm prisma migration plan --name <change>`, review, `pnpm prisma db migrate`, commit `prisma/migrations/`); never use `prisma db update` or `db init` on the Neon DB.
- **Cron switch:** `/crons off` creates `.baileys_auth/crons-off` (that folder is the server's only volume), so it survives restarts and deploys; re-linking wipes the folder and turns crons back on. Every new `@Cron` job must check `areCronsOn()`.
- **Time zone:** `TIME_ZONE` (`Asia/Baku`, in `constants.ts`) is passed explicitly to Temporal and every `@Cron`, so the process `TZ` doesn't matter. Tests run with `TZ=UTC` to catch code that relies on it.
- **Dates:** use Temporal, not `Date`. Days are `Temporal.PlainDate` (`today()` in `utils.ts`), moments are `ZonedDateTime` in `TIME_ZONE` (`atTime()`, `toZoned()` for Google Calendar times).
- **Deploy:** every push to `main` runs `.github/workflows/ci.yml`. If the checks pass, it calls `image.yml` to build `ghcr.io/yusifaliyevpro/unibot`, unless only docs or `compose.yaml` changed. Tags: `latest`, the commit sha and `<major>.<minor>.<patch>`, with major and minor from `package.json` and the patch one above the last published image, so never bump the patch by hand. The server has no repo, only `compose.yaml` and `.env` in `~/unibot`; deploying is `docker compose pull && docker compose up -d`, after the workflow finishes. It stays manual on purpose: a Baileys update can break the saved session, and nobody would notice. The image holds no secrets, `.env` comes from `env_file` (keep JSON on one line).
  - `.baileys_auth` is a volume in the server folder, so deploys keep the WhatsApp session. Delete it to re-link.
- `.gitignore` uses CRLF line endings; source files use LF. Preserve them when editing.

### Decided, not issues (don't raise again)

- **Group caches don't go stale across reconnects.** `groupCache`/`participantsCache` in `whatsapp.ts` are cleared by `groups.update` / `group-participants.update`, and WhatsApp delivers changes missed while disconnected as queued `offline` notifications on reconnect, which Baileys turns into the same events. Don't clear them on reconnect. They're needed (Baileys' `cachedGroupMetadata` avoids a metadata query per group send) and small (one entry per active group).
- **`restart: unless-stopped` in `compose.yaml`:** so the bot comes back after Docker daemon restarts (`apt upgrade`, reboot). A broken deploy restart-loops with Docker's backoff (up to 1 min) and shows as `Restarting` in `docker ps`. `docker compose start` brings a stopped bot back.
- **A failing `ready` handler crashes the bot on purpose** (e.g. `getChatById(UNICHAT)`), so the failure is visible.
- **`uniMates` is fixed at startup:** UniChat membership rarely changes and the owner restarts the bot when it does.

## Tests

- `tests/` mirrors `src/` (e.g. `src/modules/game/game.service.ts` → `tests/modules/game/game.service.test.ts`). Shared fakes (chats, messages, in-memory Prisma) are in `tests/fakes.ts`.
- `vitest.config.ts` sets fake values for every env variable, and `tests/setup.ts` disables `dotenv`, so the real `.env` is never read.
- Mock only external boundaries (Baileys socket, Google Calendar, AI model, Prisma, Adobe, HTTP) and test real code otherwise. Use the `vi.mock(import("..."))` form. AI tests run the real `generateText` against `MockLanguageModelV4` from `ai/test`.
- Assert on behaviour (what is sent, replied, reacted, stored), not on internal calls. Use `test.for` for input tables and short test names.
- `restoreMocks` is on; use fake timers (`vi.useFakeTimers({ toFake: ["Temporal"] })` + `vi.setSystemTime("...+04:00")`) for date dependent code.
