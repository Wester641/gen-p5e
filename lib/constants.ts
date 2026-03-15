// Цены моделей в центах (cents)
export const MODELS = {
  "black-forest-labs/flux-pro": {
    label: "FLUX Pro",
    price: 10, // $0.10
    description: "Топовое качество, фотореализм",
  },
  "openai/dall-e-3": {
    label: "DALL-E 3",
    price: 8, // $0.08
    description: "Детальные промпты, высокая точность",
  },
  "stability-ai/stable-diffusion-xl-base-1.0": {
    label: "Stable Diffusion XL",
    price: 1, // $0.01
    description: "Быстро и дёшево",
  },
} as const;

export type ModelId = keyof typeof MODELS;

// Минимальное пополнение — $5
export const MIN_TOPUP_CENTS = 500;

// Варианты пополнения (в центах)
export const TOPUP_OPTIONS = [500, 1000, 2000, 5000]; // $5, $10, $20, $50
