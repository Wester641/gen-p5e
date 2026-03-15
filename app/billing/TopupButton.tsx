"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Props {
  amountCents: number;
}

export default function TopupButton({ amountCents }: Props) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleTopup = async () => {
    setLoading(true);
    const res = await fetch("/api/billing/create-checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amountCents }),
    });

    const data = await res.json();

    if (!res.ok) {
      alert(data.error ?? "Ошибка оплаты");
      setLoading(false);
      return;
    }

    router.push(data.url);
  };

  return (
    <button
      onClick={handleTopup}
      disabled={loading}
      className="py-3 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl font-medium text-sm transition-colors border border-gray-700 hover:border-gray-600"
    >
      {loading ? "..." : `$${(amountCents / 100).toFixed(0)}`}
    </button>
  );
}
