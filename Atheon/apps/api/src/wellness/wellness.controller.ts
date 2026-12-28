import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  ActivityDto,
  BodyMetricDto,
  DateQuery,
  HistoryQuery,
  HydrationDto,
  WaterCorrectionDto,
  RecoveryDto,
} from './wellness.dto.js';
import { WellnessService } from './wellness.service.js';
import { DailyQuestsService } from './daily-quests.service.js';

@ApiTags('Wellness')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class WellnessController {
  constructor(private readonly service: WellnessService, private readonly quests: DailyQuestsService) {}

  @Get('quests/daily')
  dailyQuests(@CurrentUser() userId: string) {
    return this.quests.read(userId);
  }

  @Put('quests/daily/:date/:kind')
  completeQuest(@CurrentUser() userId: string, @Param('date') date: string, @Param('kind') kind: string) {
    return this.quests.complete(userId, date, kind);
  }

  @Put('quests/rest/:date')
  restDay(@CurrentUser() userId: string, @Param('date') date: string) {
    return this.quests.setRestDay(userId, date, true);
  }

  @Put('quests/rest/:date/cancel')
  cancelRest(@CurrentUser() userId: string, @Param('date') date: string) {
    return this.quests.setRestDay(userId, date, false);
  }

  @Post('activity/sync')
  syncActivity(@CurrentUser() userId: string, @Body() dto: ActivityDto) {
    return this.service.syncActivity(userId, dto);
  }

  @Get('activity/daily')
  activityDaily(@CurrentUser() userId: string, @Query() query: DateQuery) {
    return this.service.activityDaily(userId, query.date);
  }

  @Post('hydration')
  logHydration(@CurrentUser() userId: string, @Body() dto: HydrationDto) {
    return this.service.logHydration(userId, dto);
  }

  @Get('hydration/daily')
  hydrationDaily(@CurrentUser() userId: string, @Query() query: DateQuery) {
    return this.service.hydrationDaily(userId, query.date);
  }

  @Post('hydration/correction')
  correctWater(@CurrentUser() userId: string, @Body() dto: WaterCorrectionDto) {
    return this.service.correctWater(userId, dto);
  }

  @Get('hydration/history')
  hydrationHistory(
    @CurrentUser() userId: string,
    @Query() query: HistoryQuery,
  ) {
    return this.service.hydrationHistory(userId, query);
  }

  @Post('recovery/check-in')
  checkIn(@CurrentUser() userId: string, @Body() dto: RecoveryDto) {
    return this.service.checkIn(userId, dto);
  }

  @Get('recovery/history')
  recoveryHistory(@CurrentUser() userId: string, @Query() query: HistoryQuery) {
    return this.service.recoveryHistory(userId, query);
  }

  @Post('body-metrics')
  logBodyMetric(@CurrentUser() userId: string, @Body() dto: BodyMetricDto) {
    return this.service.logBodyMetric(userId, dto);
  }

  @Get('body-metrics/history')
  bodyHistory(@CurrentUser() userId: string, @Query() query: HistoryQuery) {
    return this.service.bodyHistory(userId, query);
  }
}
