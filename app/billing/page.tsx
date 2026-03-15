import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
import TopupButton from "./TopupButton";
import { TOPUP_OPTIONS } from "@/lib/constants";

interface Transaction {
  id: string;
  amount: number;
  status: string;
  created_at: string;
}

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; canceled?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const params = await searchParams;

  const [userRes, txRes] = await Promise.all([
    supabase.from("users").select("balance").eq("id", user.id).single(),
    supabase
      .from("transactions")
      .select("id, amount, status, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const balance = userRes.data?.balance ?? 0;
  const transactions = (txRes.data ?? []) as Transaction[];

  return (
    <div className="max-w-xl mx-auto space-y-8">
      <h1 className="text-3xl font-bold">Баланс</h1>

      {params.success === "1" && (
        <div className="bg-green-900/30 border border-green-700 rounded-lg px-4 py-3 text-green-400">
          ✓ Баланс успешно пополнен!
        </div>
      )}
      {params.canceled === "1" && (
        <div className="bg-yellow-900/20 border border-yellow-700 rounded-lg px-4 py-3 text-yellow-400">
          Платёж отменён.
        </div>
      )}

      {/* Balance card */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 text-center">
        <div className="text-5xl font-bold text-indigo-400">
          ${(balance / 100).toFixed(2)}
        </div>
        <div className="text-gray-400 mt-2">доступный баланс</div>
      </div>

      {/* Top-up options */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Пополнить через Stripe</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TOPUP_OPTIONS.map((cents) => (
            <TopupButton key={cents} amountCents={cents} />
          ))}
        </div>
      </div>

      {/* Transaction history */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">История пополнений</h2>
        {transactions.length === 0 ? (
          <p className="text-gray-500 text-sm">Пополнений пока не было.</p>
        ) : (
          <div className="divide-y divide-gray-800 border border-gray-800 rounded-xl overflow-hidden">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex justify-between items-center px-4 py-3 bg-gray-900 text-sm"
              >
                <div>
                  <span className="text-green-400 font-medium">
                    +${(tx.amount / 100).toFixed(2)}
                  </span>
                  <span
                    className={`ml-2 text-xs px-1.5 py-0.5 rounded ${
                      tx.status === "completed"
                        ? "bg-green-900/30 text-green-400"
                        : "bg-gray-800 text-gray-500"
                    }`}
                  >
                    {tx.status === "completed" ? "Выполнен" : tx.status}
                  </span>
                </div>
                <span className="text-gray-500">
                  {new Date(tx.created_at).toLocaleDateString("ru-RU")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
