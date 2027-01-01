import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TIME_ZONE } from "../../../lib/constants.js";
import type { Message } from "../../../lib/whatsapp.ts";
import { areCronsOn } from "./crons.handler.js";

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

const IMAGE = "yusifaliyevpro/unibot";

async function fetchJson<T>(url: string, headers?: Record<string, string>) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return (await response.json()) as T;
}

const compareVersions = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });

/** Highest version published to GHCR; the image is public, but its registry still wants an anonymous token */
async function latestVersion() {
  const { token } = await fetchJson<{ token: string }>(`https://ghcr.io/token?scope=repository:${IMAGE}:pull`);
  const { tags } = await fetchJson<{ tags: string[] }>(`https://ghcr.io/v2/${IMAGE}/tags/list?n=1000`, {
    Authorization: `Bearer ${token}`,
  });
  return tags
    .filter((tag) => /^\d+\.\d+\.\d+$/.test(tag))
    .toSorted(compareVersions)
    .at(-1);
}

async function updateLine(version: string) {
  try {
    const latest = await latestVersion();
    if (!latest) throw new Error("No published version found");
    return compareVersions(latest, version) > 0 ? `🆕 New version to deploy: *v${latest}*` : "✅ Up to date";
  } catch (error) {
    console.error("Failed to check for a new version", error);
    return "⚠️ Couldn't check for a new version";
  }
}

export async function handleStatus(msg: Message, activeGames: number) {
  // Set by the Docker build (image.yml), missing when running locally
  const { UNIBOT_VERSION: version, UNIBOT_COMMIT: commit, UNIBOT_BUILT_AT: builtAt } = process.env;
  const lines = [
    "🤖 *UniBot status*",
    "",
    `🏷 Version: ${version ? `*v${version}*` : "*dev*"}${commit ? ` (${commit.slice(0, 7)})` : ""}`,
    ...(version ? [await updateLine(version)] : []),
    `🔨 Built: ${formatTime(builtAt)}`,
    `🚀 Deployed: ${formatTime(deployedAt())}`,
    `⏱ Uptime: ${formatUptime(process.uptime())}`,
    `⏰ Cron jobs: ${areCronsOn() ? "on" : "off"}`,
    `🎮 Active games: ${activeGames}`,
    `🧠 Memory: ${Math.round(process.memoryUsage.rss() / 1024 / 1024)} MB`,
    `🟢 Node.js: ${process.version}`,
  ];
  await msg.reply(lines.join("\n"), undefined, { linkPreview: false });
}
