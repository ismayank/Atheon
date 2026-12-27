import {
  BadRequestException,
  ConflictException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ReportsService } from '../reports/reports.service.js';
import {
  AudioDto,
  ChatDto,
  ConfirmPlanDto,
  MealPhotoDto,
  PlanPdfDto,
  SynthesisDto,
  TodaysCallDto,
  TranscriptDto,
  TranslateDto,
  VoiceClonePepTalkDto,
} from './ai.dto.js';
import { AiService } from './ai.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

@ApiTags('AI Coach & Voice')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ThrottlerGuard)
@Controller('ai')
export class AiController {
  constructor(
    private readonly aiService: AiService,
    private readonly reports: ReportsService,
    private readonly db: PrismaService,
  ) {}

  @Get('health')
  @ApiOperation({ summary: 'Check Sarvam AI configuration status' })
  health() {
    return this.aiService.health();
  }

  @Post('chat')
  @ApiOperation({
    summary:
      'Chat with Atheon Coach; save the exchange to your conversation history',
  })
  async chat(@CurrentUser() userId: string, @Body() body: ChatDto) {
    const thread = body.conversationId
      ? await this.history(userId, body.conversationId)
      : undefined;
    const summary = body.includeSummary
      ? await this.reports.weekly(userId)
      : undefined;
    const response = await this.aiService.chat(
      body.prompt,
      summary,
      thread?.messages.slice(-10),
      body.language,
      body.context,
    );
    const messages = {
      create: [
        { role: 'USER' as const, content: body.prompt },
        { role: 'ASSISTANT' as const, content: response.reply },
      ],
    };
    const saved = thread
      ? await this.db.aIConversation.update({
          where: { id: thread.id, userId },
          data: { updatedAt: new Date(), messages },
          select: { id: true },
        })
      : await this.db.aIConversation.create({
          data: { userId, title: body.prompt.slice(0, 100), messages },
          select: { id: true },
        });
    return { ...response, conversationId: saved.id };
  }

  @Get('conversations')
  conversations(@CurrentUser() userId: string) {
    return this.db.aIConversation.findMany({
      where: { userId },
      select: { id: true, title: true, updatedAt: true },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: 50,
    });
  }

  @Get('conversations/:id')
  async history(
    @CurrentUser() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const thread = await this.db.aIConversation.findFirst({
      where: { id, userId },
      select: {
        id: true,
        title: true,
        messages: {
          take: 100,
          orderBy: [{ createdAt: 'desc' }, { role: 'desc' }, { id: 'desc' }],
          select: { role: true, content: true, createdAt: true },
        },
      },
    });
    if (!thread) throw new NotFoundException('Conversation not found.');
    return { ...thread, messages: thread.messages.reverse() };
  }

  @Post('speech-to-text')
  @ApiOperation({ summary: 'Transcribe audio using Sarvam Saaras v4' })
  speechToText(
    @Body()
    body: AudioDto,
  ) {
    return this.aiService.transcribeAudio(
      body.audioBase64,
      body.mimeType,
      body.language,
    );
  }

  @Post('parse-meal')
  @ApiOperation({
    summary: 'Parse structured nutrition items from a meal transcript',
  })
  parseMeal(@Body() body: TranscriptDto) {
    return this.aiService.parseMeal(body.transcript);
  }

  @Post('text-to-speech')
  @ApiOperation({
    summary: 'Synthesize speech in 11 Indian languages as base64 WAV audio via Bulbul v3',
  })
  speak(@Body() body: SynthesisDto) {
    return this.aiService.speak(body.text, body.language);
  }

  @Post('translate')
  @ApiOperation({
    summary: 'Translate text using Sarvam Mayura v1 or Sarvam Translate v1',
  })
  translate(@Body() body: TranslateDto) {
    return this.aiService.translate(
      body.text,
      body.targetLanguage,
      body.sourceLanguage,
      body.model,
    );
  }

  @Post('todays-call')
  @ApiOperation({
    summary:
      'Decide Push / Maintain / Rest using Sarvam Prism, explained by Sarvam 105B',
  })
  todaysCall(@Body() body: TodaysCallDto) {
    return this.aiService.todaysCall(body);
  }

  @Post('parse-workout')
  @ApiOperation({
    summary:
      'Preview sets from a transcript; confirm and log them using the workouts API',
  })
  parseWorkout(@Body() body: TranscriptDto) {
    return this.aiService.parseWorkout(body.transcript);
  }

  @Post('dictate-workout')
  @ApiOperation({
    summary: 'Transcribe and extract strength sets via Sarvam Dictate',
  })
  dictateWorkout(@Body() body: AudioDto) {
    return this.aiService.dictateWorkout(
      body.audioBase64,
      body.mimeType,
      body.language && body.language !== 'unknown' ? body.language : 'en-IN',
    );
  }

  @Post('analyze-meal-photo')
  @ApiOperation({
    summary: 'Estimate editable meal macros from a photo via Token Factory gemma4',
  })
  analyzeMealPhoto(@Body() body: MealPhotoDto) {
    return this.aiService.analyzeMealPhoto(body.imageBase64, body.mimeType);
  }

  @Post('parse-plan-pdf')
  @ApiOperation({
    summary: 'Parse a gym or diet plan PDF via Sarvam Document AI (sarvam-vision-v1)',
  })
  parsePlanPdf(@Body() body: PlanPdfDto) {
    return this.aiService.parsePlanPdf(body.pdfBase64, body.language);
  }

  @Post('reference-plans')
  savePlan(@CurrentUser() userId: string, @Body() body: ConfirmPlanDto) {
    return this.db.referencePlan.upsert({
      where: { userId_jobId: { userId, jobId: body.jobId } },
      create: { ...body, userId }, update: {},
      select: { id: true, name: true },
    });
  }

  @Get('reference-plans')
  listPlans(@CurrentUser() userId: string) {
    return this.db.referencePlan.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, select: { id: true, name: true } });
  }

  @Get('reference-plans/:id')
  async openPlan(@CurrentUser() userId: string, @Param('id', ParseUUIDPipe) id: string) {
    const plan = await this.db.referencePlan.findFirst({ where: { userId, id }, select: { id: true, name: true, text: true } });
    if (!plan) throw new NotFoundException('Saved plan not found.');
    return plan;
  }

  @Post('voice-clone/peptalk')
  @ApiOperation({
    summary: 'Generate a weekly recap pep talk in the user cloned voice (consent required)',
  })
  async voiceClonePepTalk(@CurrentUser() userId: string, @Body() body: VoiceClonePepTalkDto) {
    if (body.consent !== true) throw new BadRequestException('Explicit voice cloning consent is required.');
    if (body.voiceId) {
      const clone = await this.ownedClone(userId, body.voiceId);
      if (!clone.providerVoiceId) throw new ConflictException('Enrollment is not confirmed. Check saved voices before retrying.');
      return { voiceId: clone.id, ...await this.aiService.synthesizePepTalk(clone.providerVoiceId, body.summaryText, body.language) };
    }
    // The committed FK reservation prevents account erasure from racing the external upload.
    const { id } = await this.db.voiceClone.create({ data: { userId } });
    let providerVoiceId: string;
    try {
      providerVoiceId = await this.aiService.enrollVoice(id, body.refAudioBase64 ?? '', body.refMimeType, body.language);
    } catch (e) {
      if (e instanceof BadRequestException || e instanceof ServiceUnavailableException) {
        await this.db.voiceClone.deleteMany({ where: { userId, id } });
      }
      // A lost response is not proof of rejection. Retain the reservation for reconciliation.
      throw e;
    }
    try {
      await this.db.voiceClone.update({ where: { id, userId }, data: { providerVoiceId } });
      return { voiceId: id, ...await this.aiService.synthesizePepTalk(providerVoiceId, body.summaryText, body.language) };
    } catch (e) {
      // Keep the account handle discoverable if provider cleanup needs a retry.
      await this.aiService.deleteClonedVoice(providerVoiceId);
      await this.db.voiceClone.deleteMany({ where: { userId, id } });
      throw e;
    }
  }

  private async ownedClone(userId: string, id: string) {
    const clone = await this.db.voiceClone.findFirst({ where: { userId, id } });
    if (!clone) throw new NotFoundException('Voice clone not found.');
    return clone;
  }

  @Get('voice-clone')
  listClones(@CurrentUser() userId: string) {
    return this.db.voiceClone.findMany({ where: { userId }, select: { id: true }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
  }

  @Delete('voice-clone/:voiceId')
  @ApiOperation({ summary: 'Delete a cloned voice from Sarvam Voice Library' })
  async deleteClonedVoice(@CurrentUser() userId: string, @Param('voiceId', ParseUUIDPipe) id: string) {
    const clone = await this.ownedClone(userId, id);
    let providerId = clone.providerVoiceId;
    if (!providerId) {
      if (Date.now() - clone.createdAt.getTime() < 120_000) {
        throw new ConflictException('Enrollment is still pending. Retry deletion in two minutes.');
      }
      providerId = await this.aiService.findEnrollment(id) ?? null;
      if (!providerId) throw new ConflictException('Cloud enrollment is unconfirmed. Retry later or contact support; the account handle has been retained.');
    }
    await this.aiService.deleteClonedVoice(providerId);
    await this.db.voiceClone.deleteMany({ where: { id, userId } });
    return { deleted: true };
  }
}
