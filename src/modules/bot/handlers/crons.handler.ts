import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { commands } from "../../../lib/utils.js";
import type { Message } from "../../../lib/whatsapp.ts";

// In the session folder because it's the server's only volume, so the setting survives deploys
const offFile = () => join(process.cwd(), ".baileys_auth", "crons-off");

export function areCronsOn() {
  return !existsSync(offFile());
}

function setCrons(on: boolean) {
  if (on) return rmSync(offFile(), { force: true });
  mkdirSync(dirname(offFile()), { recursive: true });
  writeFileSync(offFile(), "");
}

/** "/crons on" and "/crons off" switch every cron job, a plain "/crons" only shows the state */
export async function handleCrons(msg: Message) {
  const action = msg.body.toLowerCase().match(/\/crons\s+(on|off)(?=\s|$)/)?.[1];
  if (action) setCrons(action === "on");

  const isOn = areCronsOn();
  const text = isOn
    ? "⏰ Cron jobs are *on*: daily schedules and lesson reminders are sent."
    : "🔕 Cron jobs are *off*: no daily schedules or lesson reminders until you turn them on.";
  const button = isOn ? { id: `${commands.isCrons} off`, text: "🔕 Turn off" } : { id: `${commands.isCrons} on`, text: "⏰ Turn on" };
  await msg.reply(text, undefined, { buttons: [button] });
}
