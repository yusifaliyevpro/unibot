import { describe, expect, test } from "vitest";
import { adminHelpbox, helpBox, helpBoxAZ, menuList, universityHelpbox } from "../../src/lib/messages.ts";

describe("help boxes", () => {
  test.for([
    ["helpBox", helpBox],
    ["helpBoxAZ", helpBoxAZ],
  ])("%s lists the public commands", ([, box]) => {
    for (const command of ["/help", "/menu", "/start", "/pdf", "/s"]) expect(box).toContain(`${command} `);
  });

  test("university help lists every schedule form", () => {
    const lines = universityHelpbox.split("\n").filter((line) => line.startsWith("📅"));
    expect(lines.map((line) => line.split(" - ")[0])).toEqual([
      "📅 /schedule",
      "📅 /schedule /tomorrow",
      "📅 /schedule _[1-5]_",
      "📅 /schedule _[1-5]_ /upper",
      "📅 /schedule _[1-5]_ /lower",
    ]);
  });

  test("admin help lists the admin commands", () => {
    expect(adminHelpbox).toContain("/confirm");
    expect(adminHelpbox).toContain("/echo");
    expect(adminHelpbox).toContain("/status");
    expect(adminHelpbox).toContain("/crons");
    expect(adminHelpbox).toContain("/unibot");
  });

  test("appended sections start on their own paragraph", () => {
    expect(universityHelpbox.startsWith("\n\n")).toBe(true);
    expect(adminHelpbox.startsWith("\n\n")).toBe(true);
  });
});

const ids = (options: Parameters<typeof menuList>[1]) => menuList("en", options).sections.flatMap(({ rows }) => rows.map(({ id }) => id));

describe("menuList", () => {
  const schedule = ["/schedule", "/schedule /tomorrow"];
  const general = ["/start", "/help @en"];

  test.for([
    ["a stranger", false, false, general],
    ["a group mate", true, false, [...schedule, ...general]],
    ["the bot owner", true, true, [...schedule, ...general, "/status", "/crons", "/confirm"]],
  ] as const)("offers %s only their commands", ([, isGroupMateOrChat, isBotOwner, expected]) => {
    expect(ids({ isGroupMateOrChat, isBotOwner })).toEqual(expected);
  });

  test("keeps the language", () => {
    const { buttonText, sections } = menuList("az", { isGroupMateOrChat: false, isBotOwner: false });
    expect(buttonText).toBe("Menyunu aç");
    expect(sections[0].rows.at(-1)?.id).toBe("/help @az");
  });
});
