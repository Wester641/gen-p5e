"use client";

export const dynamic = "force-dynamic";

import { useState } from "react";
import Image from "next/image";
import { MODELS, type ModelId } from "@/lib/constants";

export default function GeneratePage() {
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState<ModelId>("black-forest-labs/flux-pro");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const selectedModel = MODELS[model];

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setError("");
    setImageUrl(null);
    setLoading(true);

    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: prompt.trim(), model }),
    });

    const data = await res.json();

    if (!res.ok) {
      setError(data.error ?? "Ошибка генерации");
    } else {
      setImageUrl(data.imageUrl);
    }

    setLoading(false);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold">Генерация изображений</h1>

      {/* Model selector */}
      <div className="grid grid-cols-3 gap-3">
        {(Object.entries(MODELS) as [ModelId, (typeof MODELS)[ModelId]][]).map(
          ([id, m]) => (
            <button
              key={id}
              onClick={() => setModel(id)}
              className={`p-3 rounded-xl border text-left transition-colors ${
                model === id
                  ? "border-indigo-500 bg-indigo-950"
                  : "border-gray-700 bg-gray-900 hover:border-gray-600"
              }`}
            >
              <div className="font-medium text-sm">{m.label}</div>
              <div className="text-indigo-400 text-xs mt-1">
                ${(m.price / 100).toFixed(2)}
              </div>
            </button>
          ),
        )}
      </div>

      {/* Prompt input */}
      <div className="space-y-2">
        <label className="text-sm text-gray-400">
          Промпт{" "}
          <span className="text-gray-600">
            — опишите изображение на английском для лучшего результата
          </span>
        </label>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="A futuristic city at sunset, cyberpunk style, photorealistic..."
          rows={4}
          maxLength={1000}
          className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg focus:outline-none focus:border-indigo-500 text-white resize-none"
        />
        <div className="text-xs text-gray-600 text-right">
          {prompt.length}/1000
        </div>
      </div>

      {/* Error */}
      {error && (
        <p className="text-red-400 text-sm bg-red-900/20 border border-red-800 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {/* Generate button */}
      <button
        onClick={handleGenerate}
        disabled={loading || !prompt.trim()}
        className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <span className="animate-spin">⟳</span>
            Генерируем... (~15–30 сек)
          </>
        ) : (
          <>
            ✦ Сгенерировать — {selectedModel.label} ($
            {(selectedModel.price / 100).toFixed(2)})
          </>
        )}
      </button>

      {/* Result */}
      {imageUrl && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Результат</h2>
          <div className="relative w-full aspect-square rounded-xl overflow-hidden border border-gray-800">
            <Image
              src={imageUrl}
              alt={prompt}
              fill
              className="object-cover"
              unoptimized={imageUrl.startsWith("data:")}
            />
          </div>
          <a
            href={imageUrl}
            download="generated.png"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm transition-colors"
          >
            ↓ Скачать
          </a>
        </div>
      )}
    </div>
  );
}
