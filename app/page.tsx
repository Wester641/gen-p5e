import Link from "next/link";
import { MODELS } from "@/lib/constants";

export default function LandingPage() {
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center text-center gap-8">
      <div className="space-y-4">
        <h1 className="text-5xl font-bold tracking-tight">
          Генерируй изображения{" "}
          <span className="text-indigo-400">с помощью AI</span>
        </h1>
        <p className="text-xl text-gray-400 max-w-xl">
          FLUX Pro, DALL-E 3, Stable Diffusion — в одном месте. Плати только за
          то, что генерируешь.
        </p>
      </div>

      <div className="flex gap-4">
        <Link
          href="/register"
          className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-lg font-medium transition-colors"
        >
          Начать бесплатно
        </Link>
        <Link
          href="/login"
          className="px-6 py-3 bg-gray-800 hover:bg-gray-700 rounded-lg font-medium transition-colors"
        >
          Войти
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full max-w-3xl mt-8">
        {Object.entries(MODELS).map(([id, model]) => (
          <div
            key={id}
            className="bg-gray-900 border border-gray-800 rounded-xl p-5 text-left"
          >
            <div className="font-semibold text-white">{model.label}</div>
            <div className="text-gray-400 text-sm mt-1">
              {model.description}
            </div>
            <div className="mt-3 text-indigo-400 font-bold">
              ${(model.price / 100).toFixed(2)} / изображение
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
