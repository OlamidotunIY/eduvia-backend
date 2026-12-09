import { ConfigService } from '@nestjs/config';
import { AiProvider } from '../../domain';

interface ModelPricingPerMillionTokens {
  inputUsd: number;
  outputUsd: number;
}

const MODEL_PRICING: Record<string, ModelPricingPerMillionTokens> = {
  'gpt-4o': { inputUsd: 2.5, outputUsd: 10.0 },
  'gpt-4o-mini': { inputUsd: 0.15, outputUsd: 0.6 },
  'gemini-2.0-flash': { inputUsd: 0.1, outputUsd: 0.4 },
  'gemini-2.5-flash': { inputUsd: 0.15, outputUsd: 0.6 },
  'gemini-2.5-pro': { inputUsd: 1.25, outputUsd: 5.0 },
};

const DEFAULT_PRICING: ModelPricingPerMillionTokens = {
  inputUsd: 1.0,
  outputUsd: 3.0,
};

export const AI_PROVIDER_TIMEOUT_MS = 30_000;

export function isMockFallbackAllowed(configService: ConfigService): boolean {
  const nodeEnv =
    configService.get<string>('NODE_ENV') ?? process.env.NODE_ENV ?? '';
  if (nodeEnv === 'test') {
    return true;
  }
  return configService.get<string>('AI_ALLOW_MOCK_FALLBACK') === 'true';
}

export function estimateAiCostUsd(
  _provider: AiProvider | string,
  model: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const pricing = MODEL_PRICING[model] ?? DEFAULT_PRICING;
  const cost =
    (Math.max(0, inputTokens) / 1_000_000) * pricing.inputUsd +
    (Math.max(0, outputTokens) / 1_000_000) * pricing.outputUsd;
  return Number(cost.toFixed(6));
}

export function estimateCostFromTotalTokens(
  provider: AiProvider | string,
  model: string,
  totalTokens: number,
): number {
  // Assume 60/40 input/output split when aggregating historical total_tokens only
  const inputTokens = Math.round(totalTokens * 0.6);
  const outputTokens = Math.max(0, totalTokens - inputTokens);
  return estimateAiCostUsd(provider, model, inputTokens, outputTokens);
}
