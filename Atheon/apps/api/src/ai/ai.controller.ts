import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AiService, CoachContextPayload } from './ai.service.js';

@ApiTags('AI Coach & Voice')
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('health')
  @ApiOperation({ summary: 'Check Sarvam AI configuration status' })
  health() {
    return this.aiService.health();
  }

  @Post('chat')
  @ApiOperation({ summary: 'Chat with ATEHON Coach powered by Sarvam 105B' })
  chat(@Body() body: { prompt: string; context?: CoachContextPayload }) {
    return this.aiService.chat(body.prompt ?? '', body.context);
  }

  @Post('speech-to-text')
  @ApiOperation({ summary: 'Transcribe audio using Sarvam Saaras v4' })
  speechToText(
    @Body()
    body: {
      audioBase64: string;
      mimeType?: string;
      language?: 'en-IN' | 'hi-IN' | 'unknown';
    },
  ) {
    return this.aiService.transcribeAudio(
      body.audioBase64 ?? '',
      body.mimeType,
      body.language,
    );
  }

  @Post('parse-meal')
  @ApiOperation({ summary: 'Parse structured nutrition items from a meal transcript' })
  parseMeal(@Body() body: { transcript: string }) {
    return this.aiService.parseMeal(body.transcript ?? '');
  }
}
