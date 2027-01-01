import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { areCronsOn, handleCrons } from "../../../../src/modules/bot/handlers/crons.handler.ts";
import { fakeMessage } from "../../../fakes.ts";

let dir: string;

async function send(body: string) {
  const msg = fakeMessage({ body });
  await handleCrons(msg);
  const [text, , options] = msg.reply.mock.calls[0];
  return { text, options };
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "unibot-test-"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
});

afterEach(() => rmSync(dir, { recursive: true }));

test("crons are on by default", () => {
  expect(areCronsOn()).toBe(true);
});

test("/crons off and /crons on switch them, and offer the opposite", async () => {
  const off = await send("/crons off");
  expect(areCronsOn()).toBe(false);
  expect(off.text).toContain("*off*");
  expect(off.options).toMatchObject({ buttons: [{ id: "/crons on" }] });

  const on = await send("/CRONS  On");
  expect(areCronsOn()).toBe(true);
  expect(on.text).toContain("*on*");
  expect(on.options).toMatchObject({ buttons: [{ id: "/crons off" }] });
});

test("repeating a switch keeps it", async () => {
  await send("/crons on");
  expect(areCronsOn()).toBe(true);
  await send("/crons off");
  await send("/crons off");
  expect(areCronsOn()).toBe(false);
});

test.for(["/crons", "/crons offline"])("%j only shows the state", async (body) => {
  expect((await send(body)).text).toContain("*on*");
  await send("/crons off");
  expect((await send(body)).text).toContain("*off*");
  expect(areCronsOn()).toBe(false);
});
