import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { dayWindow } from '../common/day-window.js';
import { PrismaService } from '../prisma/prisma.service.js';

const quests = [
  { kind: 'log_meal', title: 'Log a meal today', xp: 40, coins: 15 },
  { kind: 'log_water', title: 'Log hydration', xp: 25, coins: 10 },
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
    const [done, totals] = await this.db.$transaction([
      this.db.dailyQuestCompletion.findMany({ where: { userId, date: new Date(date) }, select: { kind: true } }),
      this.db.dailyQuestCompletion.aggregate({ where: { userId }, _sum: { xp: true, coins: true } }),
    ], { isolationLevel: 'RepeatableRead' });
    return {
      date, resetsAt: end.toISOString(),
      quests: quests.map(q => ({ ...q, done: done.some(row => row.kind === q.kind) })),
      xp: totals._sum.xp ?? 0, coins: totals._sum.coins ?? 0,
    };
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
