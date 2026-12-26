import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ProfileModule } from './profile/profile.module.js';
import { AiModule } from './ai/ai.module.js';
import { OnboardingModule } from './onboarding/onboarding.module.js';
import { NutritionModule } from './nutrition/nutrition.module.js';
import { TrainingModule } from './training/training.module.js';
import { WellnessModule } from './wellness/wellness.module.js';
import { ReportsModule } from './reports/reports.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    ProfileModule,
    AiModule,
    OnboardingModule,
    TrainingModule,
    NutritionModule,
    WellnessModule,
    ReportsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
