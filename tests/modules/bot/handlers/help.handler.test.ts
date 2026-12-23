import { Logger } from "@nestjs/common";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { groups } from "../../../../src/lib/constants.ts";
import { adminHelpbox, helpBox, helpBoxAZ, helpButtons, universityHelpbox } from "../../../../src/lib/messages.ts";
import type { MessageSendOptions } from "../../../../src/lib/whatsapp.ts";
import client from "../../../../src/modules/bot/client.ts";
import { handleHelpBox, handleMenu } from "../../../../src/modules/bot/handlers/help.handler.ts";
import { fakeChat, fakeMessage } from "../../../fakes.ts";

const ADMIN_LID = "200000000000002@lid";

beforeEach(() => {
  vi.spyOn(client, "sendMessage").mockResolvedValue(undefined);
  vi.spyOn(client, "getLid").mockImplementation(async (jid) => (jid === "994500000002@s.whatsapp.net" ? ADMIN_LID : jid));
  vi.spyOn(Logger.prototype, "verbose").mockImplementation(() => {});
  vi.spyOn(Logger.prototype, "error").mockImplementation(() => {});
});

describe("handleHelpBox", () => {
  test.for([
    ["a stranger", "/help", false, helpBox],
    ["a group mate", "/help", true, helpBox + universityHelpbox],
    ["an Azerbaijani request", "/help @AZ", false, helpBoxAZ],
    ["an Azerbaijani request from a group mate", "/help @az", true, helpBoxAZ],
  ] as const)("sends the help box to %s", async ([, body, isGroupMateOrChat, expected]) => {
    const chat = fakeChat();
    const msg = fakeMessage({ body, chat });

    await handleHelpBox(chat, msg, isGroupMateOrChat);

    expect(chat.sendMessage).toHaveBeenCalledExactlyOnceWith(expected, {
      linkPreview: false,
      buttons: helpButtons(expected === helpBoxAZ),
    });
    expect(msg.react).toHaveBeenCalledWith("🚀");
  });

  test("adds the admin section for the bot owner in private", async () => {
    const chat = fakeChat({ id: ADMIN_LID });
    await handleHelpBox(chat, fakeMessage({ body: "/help", from: ADMIN_LID, chat }), true);
    expect(chat.sendMessage).toHaveBeenCalledWith(helpBox + universityHelpbox + adminHelpbox, expect.anything());
  });

  test("adds the admin section to the Azerbaijani help too", async () => {
    const chat = fakeChat({ id: ADMIN_LID });
    await handleHelpBox(chat, fakeMessage({ body: "/help @az", from: ADMIN_LID, chat }), false);
    expect(chat.sendMessage).toHaveBeenCalledWith(helpBoxAZ + adminHelpbox, expect.anything());
  });

  test("hides the admin section in groups, even for the bot owner", async () => {
    const chat = fakeChat({ isGroup: true, id: groups.UNICHAT });
    await handleHelpBox(chat, fakeMessage({ body: "/help", from: groups.UNICHAT, author: ADMIN_LID, chat }), true);
    expect(chat.sendMessage).toHaveBeenCalledWith(helpBox + universityHelpbox, expect.anything());
  });

  test("logs the request", async () => {
    const chat = fakeChat({ name: "Ali" });
    await handleHelpBox(chat, fakeMessage({ body: "/help", chat }), false);
    expect(client.sendMessage).toHaveBeenCalledWith(groups.LOG, expect.stringContaining("*HELPBOX_HANDLER* for *Ali*"));
  });

  test("reports failures", async () => {
    const chat = fakeChat();
    chat.sendMessage.mockRejectedValueOnce(new Error("not connected"));
    const msg = fakeMessage({ body: "/help", chat });

    await handleHelpBox(chat, msg, false);

    expect(msg.react).toHaveBeenCalledWith("❌");
    expect(client.sendMessage).toHaveBeenCalledWith(groups.LOG, expect.stringContaining("🔴"));
  });
});

test.for([
  [false, ["/help @az", "/help @en", "/menu @en"]],
  [true, ["/help @az", "/help @en", "/menu @az"]],
] as const)("help buttons switch the language and open the menu (az: %s)", ([isAZ, ids]) => {
  expect(helpButtons(isAZ).map(({ id }) => id)).toEqual(ids);
});

const open = async (init: Parameters<typeof fakeMessage>[0], chat = fakeChat({ id: init?.from })) => {
  await handleMenu(chat, fakeMessage({ ...init, chat }), true);
  const [text, options] = chat.sendMessage.mock.calls[0];
  return { text, sections: (options as MessageSendOptions).list!.sections.map(({ title }) => title) };
};

describe("handleMenu", () => {
  test.for([
    ["/menu", "📋 What do you need?"],
    ["/menu @AZ", "📋 Nə lazımdır?"],
  ])("%j is sent in its language", async ([body, text]) => {
    expect((await open({ body })).text).toBe(text);
  });

  test("shows admin commands to the bot owner in private only", async () => {
    expect((await open({ body: "/menu", from: ADMIN_LID })).sections).toContain("Bot Admin");
    const group = fakeChat({ isGroup: true, id: groups.UNICHAT });
    expect((await open({ body: "/menu", from: groups.UNICHAT, author: ADMIN_LID }, group)).sections).not.toContain("Bot Admin");
  });
});
