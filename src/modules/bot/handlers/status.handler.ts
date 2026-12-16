import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TIME_ZONE } from "../../../lib/constants.js";
import type { Message } from "../../../lib/whatsapp.ts";

// Lives in the container's own layer: survives restarts, but a deploy recreates the container without it
const DEPLOY_FILE = join(tmpdir(), "unibot-deployed-at");

/** Remembers when this container first started; later starts keep the first time */
export function recordDeploy() {
  try {
    writeFileSync(DEPLOY_FILE, Temporal.Now.instant().toString(), { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") console.error("Failed to record the deploy time", error);
  }
}

function deployedAt() {
  try {
    return readFileSync(DEPLOY_FILE, "utf8");
  } catch {
    return undefined;
  }
}

function formatTime(instant?: string) {
  if (!instant) return "unknown";
  return Temporal.Instant.from(instant).toZonedDateTimeISO(TIME_ZONE).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

export function formatUptime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const parts = [
    [Math.floor(minutes / 1440), "d"],
    [Math.floor(minutes / 60) % 24, "h"],
    [minutes % 60, "m"],
  ] as const;
  return (
    parts
      .filter(([value]) => value > 0)
      .map(([value, unit]) => `${value}${unit}`)
      .join(" ") || "less than a minute"
  );
}

export async function handleStatus(msg: Message, activeGames: number) {
  // Set by the Docker build (image.yml), missing when running locally
  const { UNIBOT_VERSION: version, UNIBOT_COMMIT: commit, UNIBOT_BUILT_AT: builtAt } = process.env;
  const lines = [
    "🤖 *UniBot status*",
    "",
    `🏷 Version: ${version ? `*v${version}*` : "*dev*"}${commit ? ` (${commit.slice(0, 7)})` : ""}`,
    `🔨 Built: ${formatTime(builtAt)}`,
    `🚀 Deployed: ${formatTime(deployedAt())}`,
    `⏱ Uptime: ${formatUptime(process.uptime())}`,
    `🎮 Active games: ${activeGames}`,
    `🧠 Memory: ${Math.round(process.memoryUsage.rss() / 1024 / 1024)} MB`,
    `🟢 Node.js: ${process.version}`,
  ];
  await msg.reply(lines.join("\n"), undefined, { linkPreview: false });
}
