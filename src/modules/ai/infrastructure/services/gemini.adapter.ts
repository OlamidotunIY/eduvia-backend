import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  IAiProviderPort,
  GenerateTextParams,
  AiGenerationResult,
  AiProvider,
  AiProviderError,
} from '../../domain';
import {
  AI_PROVIDER_TIMEOUT_MS,
  estimateAiCostUsd,
  isMockFallbackAllowed,
} from './ai-provider.utils';

@Injectable()
export class GeminiAdapter implements IAiProviderPort {
  private readonly logger = new Logger(GeminiAdapter.name);
  private readonly apiKey: string | null;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('GEMINI_API_KEY') ?? null;
  }

  public async generateText(
    params: GenerateTextParams,
  ): Promise<AiGenerationResult> {
    const model = params.model ?? 'gemini-2.0-flash';
    const temperature = params.temperature ?? 0.2;
    const maxTokens = params.maxTokens ?? 2000;

    if (!this.apiKey) {
      if (isMockFallbackAllowed(this.configService)) {
        this.logger.warn(
          'GEMINI_API_KEY is not configured; using deterministic mock output (test/explicit opt-in only).',
        );
        return this.generateMockResponse(params, model);
      }
      throw new AiProviderError(
        AiProvider.GEMINI,
        'GEMINI_API_KEY is not configured',
      );
    }

    try {
      const requestBody: Record<string, unknown> = {
        contents: [
          {
            role: 'user',
            parts: [{ text: params.prompt }],
          },
        ],
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
          responseMimeType: 'application/json',
        },
      };

      if (params.systemPrompt) {
        requestBody.systemInstruction = {
          parts: [{ text: params.systemPrompt }],
        };
      }

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.apiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(AI_PROVIDER_TIMEOUT_MS),
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data?.error?.message || `Gemini API request failed (${response.status})`,
        );
      }

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof text !== 'string' || !text.trim()) {
        throw new Error('Gemini returned empty completion content');
      }

      const inputTokens = data.usageMetadata?.promptTokenCount ?? 0;
      const outputTokens = data.usageMetadata?.candidatesTokenCount ?? 0;
      const tokensUsed =
        data.usageMetadata?.totalTokenCount ?? inputTokens + outputTokens;

      return {
        text,
        tokensUsed,
        inputTokens,
        outputTokens,
        estimatedCostUsd: estimateAiCostUsd(
          AiProvider.GEMINI,
          model,
          inputTokens,
          outputTokens,
        ),
        model,
        provider: AiProvider.GEMINI,
      };
    } catch (err: any) {
      if (isMockFallbackAllowed(this.configService)) {
        this.logger.warn(
          `Gemini request failed (${err.message}); falling back to mock response (test/explicit opt-in only).`,
        );
        return this.generateMockResponse(params, model);
      }
      if (err instanceof AiProviderError) {
        throw err;
      }
      throw new AiProviderError(
        AiProvider.GEMINI,
        err?.message ?? 'Gemini request failed',
        err,
      );
    }
  }

  private generateMockResponse(
    params: GenerateTextParams,
    model: string,
  ): AiGenerationResult {
    let text = '{}';
    if (params.prompt.includes('questions') || params.prompt.includes('curriculumNode')) {
      text = JSON.stringify({
        questions: [
          {
            stem: 'Factorize completely: x² - 9',
            type: 'short_answer',
            markScheme: '(x - 3)(x + 3). Award 1 mark for difference of two squares method.',
            maxMarks: 1,
            difficultyLevel: 2,
            options: null,
          },
        ],
      });
    } else if (params.prompt.includes('lesson report') || params.prompt.includes('summary')) {
      text = JSON.stringify({
        summary:
          'Excellent progression on core concepts today. Student engaged well with practice problems.',
        strengths: ['Great retention of definitions', 'Consistent computational accuracy'],
        areasForImprovement: ['Self-checking multi-step calculations'],
        nextSteps: 'Advance to mixed difficulty practice exercises.',
      });
    } else if (
      params.prompt.includes('mastery graph') ||
      params.prompt.includes('next lesson') ||
      params.prompt.includes('suggestion')
    ) {
      text = JSON.stringify({
        suggestion: {
          curriculumNodeId: 'node-suggestion-002',
          nodeName: 'Simultaneous Linear Equations',
          rationale:
            'High mastery in single-variable linear equations enables smooth transition to two variables.',
          prerequisitesMet: true,
          recommendedQuestions: ['q-gemini-1'],
        },
        alternativeSuggestions: [],
      });
    }

    return {
      text,
      tokensUsed: 135,
      model,
      provider: AiProvider.GEMINI,
    };
  }
}
