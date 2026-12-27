import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { dayWindow } from '../common/day-window.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const waterQuest = { kind: 'log_water', title: 'Log hydration', xp: 25, coins: 10 };
const quests = [
  { kind: 'log_meal', title: 'Log a meal today', xp: 40, coins: 15 },
  waterQuest,
  { kind: 'log_session', title: 'Check in on training or rest', xp: 50, coins: 20 },
];

@Injectable()
export class DailyQuestsService {
  constructor(private readonly db: PrismaService) {}

  private async today(userId: string) {
    const settings = await this.db.userSettings.findUnique({ where: { userId }, select: { timezone: true } });
    return dayWindow(undefined, settings?.timezone ?? null);
  }

  async read(userId: string) {
    const { date, end } = await this.today(userId);
    const [done, totals, days] = await this.db.$transaction([
      this.db.dailyQuestCompletion.findMany({ where: { userId, date: new Date(date) }, select: { kind: true } }),
      this.db.dailyQuestCompletion.aggregate({ where: { userId }, _sum: { xp: true, coins: true } }),
      this.db.dailyQuestCompletion.groupBy({
        by: ['date'], where: { userId, date: { lte: new Date(date) } },
        _sum: { xp: true }, orderBy: { date: 'asc' },
      }),
    ], { isolationLevel: 'RepeatableRead' });
    let streakDays = 0, longestStreak = 0, previous = 0;
    const dayMs = 86_400_000;
    for (const day of days) {
      const stamp = day.date.getTime();
      if (stamp !== previous + dayMs) streakDays = 0;
      // A rest-only day bridges a gap but does not earn a training day.
      if ((day._sum.xp ?? 0) > 0) streakDays++;
      longestStreak = Math.max(longestStreak, streakDays);
      previous = stamp;
    }
    if (new Date(date).getTime() - previous > dayMs) streakDays = 0;
    return {
      streakDays, longestStreak, restDayActive: done.some(row => row.kind === 'rest_day'),
      date, resetsAt: end.toISOString(),
      quests: quests.map(q => ({ ...q, done: done.some(row => row.kind === q.kind) })),
      xp: totals._sum.xp ?? 0, coins: totals._sum.coins ?? 0,
    };
  }

  async setRestDay(userId: string, date: string, active: boolean) {
    if (date !== (await this.today(userId)).date) throw new ConflictException('The quest day changed. Refresh your quests.');
    const key = { userId, date: new Date(date), kind: 'rest_day' };
    if (active) await this.db.dailyQuestCompletion.createMany({ data: [{ ...key, xp: 0, coins: 0 }], skipDuplicates: true });
    else await this.db.dailyQuestCompletion.deleteMany({ where: key });
    return this.read(userId);
  }

  async complete(userId: string, date: string, kind: string) {
    const quest = quests.find(q => q.kind === kind);
    if (!quest) throw new BadRequestException('Unknown daily quest.');
    if (date !== (await this.today(userId)).date) throw new ConflictException('The quest day changed. Refresh your quests.');
    const result = await this.db.dailyQuestCompletion.createMany({
      data: [{ userId, date: new Date(date), kind, xp: quest.xp, coins: quest.coins }],
      skipDuplicates: true,
    });
    return { awarded: result.count === 1 };
  }
}
