# UniBot

A WhatsApp bot built for our university group — that's where the name comes from. We still actively use it.

## Warning

This project requires domain knowledge to set up and run. If you are not familiar with the technologies involved (NestJS, Prisma, Neon Database, WhatsApp Web, Google Calendar API, etc.), you will likely have a hard time getting it running.

## Prerequisites

- Node.js 22+
- pnpm
- A [Neon](https://neon.tech) PostgreSQL database
- A Google Cloud project with Calendar API enabled and OAuth 2.0 credentials
- An [OpenRouter](https://openrouter.ai) API key
- An [Adobe PDF Services](https://developer.adobe.com/document-services) API key (optional)
- A deployed instance of the sticker generator (optional, see `.env.example`)

## Setup

1. Clone the repository:

   ```bash
   git clone <repo-url>
   cd unibot
   ```

2. Install dependencies:

   ```bash
   pnpm install
   ```

3. Copy `.env.example` to `.env` and fill in all the required values:

   ```bash
   cp .env.example .env
   ```

4. Apply the migrations (on an empty database this creates the tables):

   ```bash
   pnpm prisma db migrate
   ```

5. Run in development mode:
   ```bash
   pnpm dev
   ```

On first run, a QR code will appear in the terminal — scan it with WhatsApp to authenticate. Wait at least 2 minutes before editing any code or quiting dev, otherwise you will need to scan QR code next time again. Dev server needs to sync itself especially if you have long chat history, it may take 5 minutes. I highly recommend to use a second number, but this second number must be bought in at least 6 months ago and used normally for a while otherwise Whatsapp can block that. I never faced a ban from Whatsapp.

## Running 24/7

To keep the bot running continuously, you need a server with Docker. Every push to `main` that passes the checks builds an image and pushes it to GitHub Container Registry (`.github/workflows/image.yml`), so the server only downloads it and never builds or clones the repo.

On a fork, change `yusifaliyevpro/unibot` in `compose.yaml` and the workflow to your own repo, and after the first workflow run make the package public in its GitHub package settings (or run `docker login ghcr.io` on the server).

### Server setup

Put `compose.yaml` and your `.env` in one folder on the server:

```bash
mkdir ~/unibot
scp compose.yaml .env your-server:~/unibot/
```

The `.env` is read with Compose's `env_file`, so keep `GOOGLE_TOKEN` JSON on a single line.

### Deployment

Wait for the "Docker image" workflow on GitHub to finish, then on the server:

```bash
cd ~/unibot
docker compose pull && docker compose up -d && docker compose logs -f
```

### Automatic updates

To let the server check for a new image every 5 minutes, except between 09:00 and 18:00 so lessons aren't interrupted, run `crontab -e` on it and add:

```cron
*/5 0-8,18-23 * * * cd ~/unibot && [ -n "$(docker compose ps -q)" ] && { docker compose pull -q && docker compose up -d && docker image prune -f; } 2>&1 | logger -t unibot-deploy
```

The hours are in the server's time zone (`timedatectl` shows it). It also removes the replaced images, and does nothing while the image is unchanged or the bot is stopped with `docker compose stop`. `journalctl -t unibot-deploy` shows its log.

### Versions

Images are tagged `latest`, `<major>.<minor>.<patch>` and the commit sha. Major and minor come from `version` in `package.json`, and the patch goes up by one with every image, starting over when they change. The bot owner can send `/status` to see the running version and the last deploy. To roll back, replace `latest` with an older version in the server's `compose.yaml` and run `docker compose up -d`.

**Notes:**

- On first deploy, a QR code appears in the logs — scan it with WhatsApp to pair. The session is kept in `~/unibot/.baileys_auth`, so later deploys don't need a new scan. Delete that folder to re-link.
- `docker compose logs -f` shows logs, `docker compose stop` stops the bot and `docker compose start` brings it back.
- Using a secondary WhatsApp number can reduce the risk of temporary bans, but it should be an established number used for at least 6 months.

## Deprecated

The `deprecated/` folder contains services and features that were built thinking the group would need them, but turned out to be either barely used or made obsolete by WhatsApp itself.

- **Mention all** — sent a mention to every group member. Removed because WhatsApp later added this as a built-in feature.
- **Task manager** — let members add homework assignments and retrieve them via bot commands, with Google Calendar integration to find the next class occurrence. The feature worked but wasn't actively used, so the Prisma model and all related code were commented out.
- **Group registry** — stored group metadata in the database to support features like the daily quote broadcast. Removed along with those features.
- **Daily quotes** — sent a motivational quote to registered groups every morning at 8 AM. Quietly dropped during a refactor.
- **URL shortener** — generated short links with custom slugs stored in the database. Removed during a cleanup pass.
- **Wikipedia search** — searched Wikipedia in Azerbaijani, Turkish, or English and returned a summary with an image. Low usage, so it was cut.
- **QR code generator** — converted any text to a QR code image. Removed alongside other low-traffic handlers.
- **Code screenshot** — rendered code snippets as styled images using [ray.so](https://ray.so) via Puppeteer. Too complex for how rarely it was used.
- **Campus map** — sent a static image of the AzTU campus map on request. Removed during a major refactor, everyone in group now remembers map) (optional)

## 3sual.json

The project uses data scraped from [3sual.az](https://3sual.az). There is a Python scraper for this, but it cannot be shared here. You can either find your own way to scrape the database, or just use the `3sual.json` file already included in the repository.
