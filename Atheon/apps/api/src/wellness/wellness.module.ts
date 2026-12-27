import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { WellnessController } from './wellness.controller.js';
import { WellnessService } from './wellness.service.js';
import { DailyQuestsService } from './daily-quests.service.js';

@Module({
  imports: [AuthModule],
  controllers: [WellnessController],
  providers: [WellnessService, DailyQuestsService, JwtAuthGuard],
  exports: [WellnessService],
})
export class WellnessModule {}
