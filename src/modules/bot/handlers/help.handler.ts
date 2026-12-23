import { BotOwnerID } from "../../../lib/constants.js";
import { sendLog, sendErrorLog } from "../../../lib/logger.js";
import { LogMessages } from "../../../lib/logger_messages.js";
import { adminHelpbox, helpBox, helpButtons, universityHelpbox, helpBoxAZ, menuList, menuText } from "../../../lib/messages.js";
import type { Chat, Message } from "../../../lib/whatsapp.ts";
import client from "../client.js";

export async function handleHelpBox(chat: Chat, msg: Message, isGroupMateOrChat: boolean) {
  try {
    const isAZ = msg.body.toLowerCase().includes("@az");
    const isBotOwner = !chat.isGroup && msg.from === (await client.getLid(BotOwnerID));
    const messageBody = (isAZ ? helpBoxAZ : helpBox + (isGroupMateOrChat ? universityHelpbox : "")) + (isBotOwner ? adminHelpbox : "");
    await chat.sendMessage(messageBody, { linkPreview: false, buttons: helpButtons(isAZ) });
    await msg.react("🚀");
    await sendLog(LogMessages.HELPBOX_HANDLER, msg);
  } catch (error) {
    await sendErrorLog(LogMessages.HELPBOX_HANDLER, msg, error);
  }
}

/** Tappable menu of the commands that work on their own, i.e. not as a reply or with text */
export async function handleMenu(chat: Chat, msg: Message, isGroupMateOrChat: boolean) {
  const language = msg.body.toLowerCase().includes("@az") ? "az" : "en";
  const isBotOwner = !chat.isGroup && msg.from === (await client.getLid(BotOwnerID));
  await chat.sendMessage(menuText[language], { list: menuList(language, { isGroupMateOrChat, isBotOwner }) });
}
