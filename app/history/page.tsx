import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
import Image from "next/image";
import { MODELS } from "@/lib/constants";

interface Generation {
  id: string;
  model: string;
  prompt: string;
  image_url: string | null;
  cost: number;
  status: string;
  created_at: string;
}

export default async function HistoryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: generations } = await supabase
    .from("generations")
    .select("id, model, prompt, image_url, cost, status, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold">История генераций</h1>

      {!generations?.length ? (
        <div className="text-center py-20 text-gray-500">
          <div className="text-5xl mb-4">🖼️</div>
          <p>
            Генераций пока нет.{" "}
            <a href="/generate" className="text-indigo-400 hover:underline">
              Создать первую →
            </a>
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {(generations as Generation[]).map((gen) => (
            <div
              key={gen.id}
              className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden"
            >
              {gen.image_url && gen.status === "done" ? (
                <div className="relative aspect-square">
                  <Image
                    src={gen.image_url}
                    alt={gen.prompt}
                    fill
                    className="object-cover"
                    unoptimized
                  />
                </div>
              ) : (
                <div className="aspect-square flex items-center justify-center bg-gray-800 text-gray-500 text-sm">
                  {gen.status === "pending" ? "⏳ Генерация..." : "❌ Ошибка"}
                </div>
              )}

              <div className="p-3 space-y-1">
                <div className="text-xs text-indigo-400 font-medium">
                  {MODELS[gen.model as keyof typeof MODELS]?.label ?? gen.model}
                </div>
                <p className="text-sm text-gray-300 line-clamp-2">
                  {gen.prompt}
                </p>
                <div className="flex justify-between text-xs text-gray-500 pt-1">
                  <span>${(gen.cost / 100).toFixed(2)}</span>
                  <span>
                    {new Date(gen.created_at).toLocaleDateString("ru-RU")}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
