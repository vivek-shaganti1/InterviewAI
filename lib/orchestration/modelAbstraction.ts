import { getGroqClient } from "@/lib/groqClient";

/**
 * Single-provider model layer.
 *
 * This used to advertise openai / claude / gemini routing. Those branches only
 * ever `console.log`-ed and fell through to Groq, `options.model` was ignored in
 * favour of a hardcoded model id, and one of the advertised model ids was not a
 * real one. An abstraction that silently ignores its own parameters is worse
 * than no abstraction, so the fake providers are gone. What remains passes the
 * caller's `model`, `temperature` and `maxTokens` through honestly.
 *
 * To add a real second provider, add a branch that actually calls it and throws
 * when its credentials are absent — do not reintroduce a silent fallback.
 */

export const DEFAULT_MODEL = "gpt-oss-120b";

export interface ModelRequestOptions {
  /** Model id passed straight to the provider. Defaults to DEFAULT_MODEL. */
  model?: string;
  temperature?: number;
  responseFormat?: "json_object" | "text";
  /** Upper bound on the completion size. Set this per call site. */
  maxTokens?: number;
}

export class ModelAbstractionLayer {
  /**
   * Executes a text or JSON completion against the Groq provider.
   */
  static async executeCompletion(
    messages: Array<any>,
    options: ModelRequestOptions = {}
  ): Promise<string> {
    const model = options.model || DEFAULT_MODEL;
    const temperature = options.temperature ?? 0.2;
    const responseFormat = options.responseFormat || "text";

    const client = getGroqClient();
    const completion = await client.chat.completions.create({
      messages,
      model,
      temperature,
      ...(options.maxTokens ? { max_tokens: options.maxTokens } : {}),
      response_format: responseFormat === "json_object" ? { type: "json_object" } : undefined
    });

    return completion.choices[0]?.message?.content || "";
  }
}
