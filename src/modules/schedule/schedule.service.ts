import type { calendar_v3 } from "@googleapis/calendar";
import { Injectable } from "@nestjs/common";
import { SCHOOL_DAYS } from "../../lib/constants.js";
import { commands, today, toZoned, weekType } from "../../lib/utils.js";
import type { Chat, ListMenu } from "../../lib/whatsapp.ts";
import { GoogleCalendarService } from "../../modules/calendar/calendar.service.js";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

/** Menu under every requested schedule: today, tomorrow and each lesson day of both weeks */
function dayMenu(): ListMenu {
  const { isSchedule, isForTomorrow, isUpper, isLower } = commands;
  const currentWeek = weekType(today());
  const weekSection = (week: "upper" | "lower") => ({
    title: `${week === "upper" ? "Upper" : "Lower"} week${week === currentWeek ? " (this week)" : ""}`,
    rows: WEEKDAYS.slice(0, SCHOOL_DAYS).map((title, i) => ({
      id: `${isSchedule} ${i + 1} ${week === "upper" ? isUpper : isLower}`,
      title,
    })),
  });
  return {
    buttonText: "📅 Pick another day",
    sections: [
      {
        title: "Quick",
        rows: [
          { id: isSchedule, title: "Today" },
          { id: `${isSchedule} ${isForTomorrow}`, title: "Tomorrow" },
        ],
      },
      weekSection("upper"),
      weekSection("lower"),
    ],
  };
}

@Injectable()
export class ScheduleService {
  constructor(private calendarService: GoogleCalendarService) {}

  async sendSchedule(chat: Chat, isForTomorrow: boolean) {
    const targetDay = isForTomorrow ? today().add({ days: 1 }) : today();
    const events = await this.calendarService.getSchedule(targetDay);
    return await chat.sendMessage(this.generateScheduleText(events, targetDay), { list: dayMenu() });
  }

  /** weekday: 1 (Monday) - 5 (Friday). Without week, both weeks are sent (as one if they're identical) */
  async sendDaySchedule(chat: Chat, weekday: number, week?: "upper" | "lower") {
    const dayName = WEEKDAYS[weekday - 1];
    const options = { list: dayMenu() };
    const now = today();
    const date = now.add({ days: (weekday - now.dayOfWeek + 7) % 7 });
    const nextWeek = date.add({ weeks: 1 });
    const [upperDate, lowerDate] = weekType(date) === "upper" ? [date, nextWeek] : [nextWeek, date];

    if (week) {
      const events = await this.calendarService.getSchedule(week === "upper" ? upperDate : lowerDate);
      return await chat.sendMessage(this.formatSchedule(`*${dayName}* (*${week.toUpperCase()}*)`, events), options);
    }

    const [upper, lower] = await Promise.all([this.calendarService.getSchedule(upperDate), this.calendarService.getSchedule(lowerDate)]);
    if (this.eventLines(upper) === this.eventLines(lower))
      return await chat.sendMessage(this.formatSchedule(`*${dayName}*`, upper), options);
    await chat.sendMessage(this.formatSchedule(`*${dayName}* (*UPPER*)`, upper));
    await chat.sendMessage(this.formatSchedule(`*${dayName}* (*LOWER*)`, lower), options);
  }

  /** Titled "Today", "Tomorrow" or the weekday name of `targetDay`, with its week type */
  generateScheduleText(events: calendar_v3.Schema$Event[], targetDay: Temporal.PlainDate) {
    const now = today();
    const dayLabel = targetDay.equals(now) ? "today" : targetDay.equals(now.add({ days: 1 })) ? "tomorrow" : null;
    const dayName = targetDay.toLocaleString("en-US", { weekday: "long" });
    if (!events.length) return `You are free ${dayLabel ?? `on ${dayName}`}😊`;

    const title = dayLabel ? `${dayLabel[0].toUpperCase()}${dayLabel.slice(1)}` : dayName;
    return this.formatSchedule(`*${title}* (*${weekType(targetDay).toUpperCase()}*)`, events);
  }

  private formatSchedule(title: string, events: calendar_v3.Schema$Event[]) {
    return `${title}\n\n${events.length ? this.eventLines(events) : "You are free😊"}`;
  }

  private eventLines(events: calendar_v3.Schema$Event[]) {
    return events
      .map((event) => {
        // All-day events (e.g. holidays) have a date but no time
        if (!event.start?.dateTime) return `📅 All day | ${event.summary}`;
        return `📅 ${this.lessonTime(event.start.dateTime)}-${this.lessonTime(event.end?.dateTime)} | ${event.summary}`;
      })
      .join("\n");
  }

  /** "HH:MM" of a Google Calendar `dateTime` */
  private lessonTime(dateTime: string | null | undefined) {
    return dateTime ? toZoned(dateTime).toPlainTime().toString({ smallestUnit: "minute" }) : "?";
  }
}
