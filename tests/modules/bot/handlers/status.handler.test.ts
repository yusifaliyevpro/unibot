import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { fakeMessage } from "../../../fakes.ts";

let dir: string;

/** GHCR with these image tags */
function registry(tags: string[]) {
  const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => Response.json(url.includes("/token") ? { token: "anon" } : { tags }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

// The deploy file's path is set on import, so each test imports the handler with its own temp folder
async function load() {
  vi.resetModules();
  return await import("../../../../src/modules/bot/handlers/status.handler.ts");
}

async function status() {
  const { handleStatus } = await load();
  const msg = fakeMessage({ body: "/status" });
  await handleStatus(msg, 3);
  return msg.reply.mock.calls[0][0] as string;
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "unibot-test-"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  for (const name of ["TMPDIR", "TEMP", "TMP"]) vi.stubEnv(name, dir);
  for (const name of ["UNIBOT_VERSION", "UNIBOT_COMMIT", "UNIBOT_BUILT_AT"]) vi.stubEnv(name, undefined);
  vi.useFakeTimers({ toFake: ["Temporal"] });
  registry(["latest", "1.0.11"]);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  rmSync(dir, { recursive: true });
});

describe("/status", () => {
  test("shows the version, build and deploy times in Baku time", async () => {
    vi.stubEnv("UNIBOT_VERSION", "1.0.11");
    vi.stubEnv("UNIBOT_COMMIT", "c8ddf636fba87bd5fe474c521c0592b742a54afd");
    vi.stubEnv("UNIBOT_BUILT_AT", "2026-12-16T16:00:00Z");
    vi.setSystemTime("2026-12-16T20:05:00+04:00");
    (await load()).recordDeploy();

    const text = await status();
    expect(text).toContain("*v1.0.11* (c8ddf63)");
    expect(text).toMatch(/Built: 16 Dec 2026,? 20:00/);
    expect(text).toMatch(/Deployed: 16 Dec 2026,? 20:05/);
    expect(text).toContain("Active games: 3");
  });

  test("a restart keeps the deploy time", async () => {
    vi.setSystemTime("2026-12-16T20:05:00+04:00");
    (await load()).recordDeploy();
    vi.setSystemTime("2026-12-18T09:00:00+04:00");
    (await load()).recordDeploy();
    expect(await status()).toMatch(/Deployed: 16 Dec 2026,? 20:05/);
  });

  test("works without build info", async () => {
    const text = await status();
    expect(text).toContain("Version: *dev*\n");
    expect(text).toContain("Built: unknown");
    expect(text).toContain("Deployed: unknown");
  });

  test("shows whether the cron jobs are on", async () => {
    expect(await status()).toContain("Cron jobs: on");
    mkdirSync(join(dir, ".baileys_auth"));
    writeFileSync(join(dir, ".baileys_auth", "crons-off"), "");
    expect(await status()).toContain("Cron jobs: off");
  });

  describe("new version", () => {
    beforeEach(() => {
      vi.stubEnv("UNIBOT_VERSION", "1.0.9");
      vi.spyOn(console, "error").mockImplementation(() => {});
    });

    test.for([
      ["a newer patch", ["1.0.10", "1.0.9", "latest"], "🆕 New version to deploy: *v1.0.10*"],
      ["a newer minor", ["1.1.0", "1.0.12", "5616d7db1fad595049c402a259b3636c45051655"], "🆕 New version to deploy: *v1.1.0*"],
      ["the running version", ["1.0.8", "1.0.9", "latest"], "✅ Up to date"],
      ["only older versions", ["1.0.8"], "✅ Up to date"],
      ["no versions", ["latest"], "⚠️ Couldn't check for a new version"],
    ] as const)("with %s published", async ([, tags, line]) => {
      registry([...tags]);
      expect((await status()).split("\n")[3]).toBe(line);
    });

    test.for([
      ["is unreachable", async () => Promise.reject(new Error("timeout"))],
      ["refuses", async () => new Response("denied", { status: 403 })],
    ] as const)("still answers when the registry %s", async ([, respond]) => {
      vi.stubGlobal("fetch", vi.fn(respond));
      const text = await status();
      expect(text).toContain("⚠️ Couldn't check for a new version");
      expect(text).toContain("Active games: 3");
    });

    test("is not checked when running locally", async () => {
      vi.stubEnv("UNIBOT_VERSION", undefined);
      const fetchMock = registry(["1.1.0"]);
      expect(await status()).not.toContain("version to deploy");
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});

test.for([
  [0, "less than a minute"],
  [59, "less than a minute"],
  [60, "1m"],
  [3 * 3600 + 12 * 60 + 5, "3h 12m"],
  [2 * 86400 + 60, "2d 1m"],
] as const)("%d seconds of uptime is %j", async ([seconds, expected]) => {
  const { formatUptime } = await load();
  expect(formatUptime(seconds)).toBe(expected);
});
