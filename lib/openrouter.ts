import { ModelId } from "./constants";

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/images/generations";

interface GenerateImageResult {
  imageUrl: string;
}

export async function generateImage(
  model: ModelId,
  prompt: string,
): Promise<GenerateImageResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set");

  const response = await fetch(OPENROUTER_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer":
        process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
      "X-Title": "GenAI Platform",
    },
    body: JSON.stringify({
      model,
      prompt,
      n: 1,
      size: "1024x1024",
    }),
  });

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ error: { message: "Unknown error" } }));
    throw new Error(
      error?.error?.message ?? `OpenRouter error: ${response.status}`,
    );
  }

  const data = await response.json();

  // OpenRouter возвращает либо URL, либо base64
  const item = data?.data?.[0];
  if (!item) throw new Error("OpenRouter: пустой ответ");

  const imageUrl: string = item.url ?? item.b64_json;
  if (!imageUrl) throw new Error("OpenRouter: нет URL изображения");

  return { imageUrl };
}
