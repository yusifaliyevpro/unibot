import { commands } from "./utils.js";
import type { Button, ListMenu } from "./whatsapp.ts";

export const helpBox = `Hi 👋, I'm UniBot created by Yusif Aliyev. 

*❗ Don't write [ ] brackets*

🚀 ${commands.isHelp} _@[az|en]_ - Helpbox 

📋 ${commands.isMenu} _@[az|en]_ - Command menu

🧠 ${commands.isStart} - Start an intellectual Game

📄 ${commands.isPDF} - Convert to PDF (reply to a message)

🖼 ${commands.isSticker} - Text/Image to sticker (reply to message)`;

export const helpBoxAZ = `Salam 👋, Mənim adım UniBot'dur, Yusif Aliyev tərəfindən yaradılmışam.

*❗ [ ] Mötərizələrsiz yazın*

🚀 ${commands.isHelp} _@[az|en]_ - Kömək qutusu

📋 ${commands.isMenu} _@[az|en]_ - Əmrlər menyusu

🧠 ${commands.isStart} - İntellektual oyuna başla

📄 ${commands.isPDF} - İstənilən formatdan PDF-ə çevir (reply olaraq göndər)

🖼 ${commands.isSticker} - Şəkli/mesajı stikerə çevir (reply olaraq)`;

export const universityHelpbox = `

*Only our Chat Group and mates*

📅 ${commands.isSchedule} - Schedule of *today*
📅 ${commands.isSchedule} ${commands.isForTomorrow} - Schedule of *tomorrow*
📅 ${commands.isSchedule} _[1-5]_ - Schedule of a weekday (1 = Monday, 5 = Friday)
📅 ${commands.isSchedule} _[1-5]_ ${commands.isUpper} - Weekday schedule of the *upper* week
📅 ${commands.isSchedule} _[1-5]_ ${commands.isLower} - Weekday schedule of the *lower* week`;

export const adminHelpbox = `

*🔐 Bot Admin only*

🆔 ${commands.isConfirm} - Get the chat ID (for .env group IDs)
📊 ${commands.isStatus} - Running version, new version to deploy, last deploy and uptime
⏰ ${commands.isCrons} _[on|off]_ - Turn the daily schedules and lesson reminders on or off
🗣 ${commands.isEcho} _[text]_ - Send the text as UniBot
🤖 ${commands.isUniBot} _[message]_ - Talk to UniBot AI in private (e.g. schedule requests)`;

export const helpButtons = (isAZ: boolean): Button[] => [
  { id: `${commands.isHelp} @az`, text: "🇦🇿 AZ" },
  { id: `${commands.isHelp} @en`, text: "🇬🇧 EN" },
  { id: `${commands.isMenu} @${isAZ ? "az" : "en"}`, text: isAZ ? "📋 Menyu" : "📋 Menu" },
];

type Language = "az" | "en";

export const menuText: Record<Language, string> = { en: "📋 What do you need?", az: "📋 Nə lazımdır?" };

/** /pdf, /s, /echo and /unibot are left out, they need a replied message or text */
export function menuList(
  language: Language,
  { isGroupMateOrChat, isBotOwner }: { isGroupMateOrChat: boolean; isBotOwner: boolean },
): ListMenu {
  const t = (en: string, az: string) => (language === "az" ? az : en);
  const { isSchedule, isForTomorrow, isStart, isHelp, isConfirm, isStatus, isCrons } = commands;
  return {
    buttonText: t("Open menu", "Menyunu aç"),
    sections: [
      ...(isGroupMateOrChat
        ? [
            {
              title: t("Schedule", "Dərs cədvəli"),
              rows: [
                { id: isSchedule, title: t("📅 Today", "📅 Bu gün") },
                { id: `${isSchedule} ${isForTomorrow}`, title: t("📅 Tomorrow", "📅 Sabah") },
              ],
            },
          ]
        : []),
      {
        title: t("General", "Ümumi"),
        rows: [
          { id: isStart, title: t("🧠 Start a game", "🧠 Oyuna başla"), description: t("Random package", "Təsadüfi paket") },
          { id: `${isHelp} @${language}`, title: t("🚀 Help", "🚀 Kömək") },
        ],
      },
      ...(isBotOwner
        ? [
            {
              title: "Bot Admin",
              rows: [
                { id: isStatus, title: "📊 Status" },
                { id: isCrons, title: "⏰ Cron jobs" },
                { id: isConfirm, title: "🆔 Chat ID" },
              ],
            },
          ]
        : []),
    ],
  };
}
