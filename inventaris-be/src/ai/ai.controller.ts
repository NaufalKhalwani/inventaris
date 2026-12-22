import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '../common/guards/rate-limit.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { AiService } from './ai.service.js';
import { AskAiDto } from './dto/ask-ai.dto.js';

@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('ask')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  ask(@Body() dto: AskAiDto) {
    return this.aiService.ask(dto.prompt);
  }
}
