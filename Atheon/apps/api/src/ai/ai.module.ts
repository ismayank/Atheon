import { Module } from '@nestjs/common';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '../auth/auth.module.js';
import { ReportsModule } from '../reports/reports.module.js';

@Module({
  imports: [
    AuthModule,
    ReportsModule,
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 20,
        getTracker: (req) => String(req.user.sub),
      },
    ]),
  ],
  controllers: [AiController],
  providers: [AiService],
  exports: [AiService],
})
export class AiModule {}
