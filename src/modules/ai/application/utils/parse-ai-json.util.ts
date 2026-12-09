import { AiProvider, AiProviderError } from '../../domain';

export function parseStrictAiJson(
  rawText: string,
  provider: AiProvider | string,
  validator?: (parsed: Record<string, any>) => boolean,
  validationErrorMessage = 'AI response JSON failed schema validation',
): Record<string, any> {
  let cleaned = (rawText ?? '').trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (error: any) {
    throw new AiProviderError(
      provider,
      `Invalid JSON output from LLM: ${error?.message ?? 'parse error'}`,
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new AiProviderError(provider, 'Expected a JSON object response from LLM');
  }

  const record = parsed as Record<string, any>;
  if (validator && !validator(record)) {
    throw new AiProviderError(provider, validationErrorMessage);
  }

  return record;
}
