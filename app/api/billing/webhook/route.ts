import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/server";
import Stripe from "stripe";

// ВАЖНО: этот маршрут исключён из middleware (не требует Cookie)
export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Нет подписи Stripe" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch (err) {
    console.error("[webhook] Невалидная подпись:", err);
    return NextResponse.json({ error: "Невалидная подпись" }, { status: 400 });
  }

  // Обрабатываем только успешные платежи
  if (event.type !== "checkout.session.completed") {
    return NextResponse.json({ received: true });
  }

  const session = event.data.object as Stripe.Checkout.Session;

  if (session.payment_status !== "paid") {
    return NextResponse.json({ received: true });
  }

  const userId = session.metadata?.userId;
  const amountCents = Number(session.metadata?.amountCents);

  if (!userId || !amountCents) {
    console.error("[webhook] Нет userId или amountCents в metadata");
    return NextResponse.json({ error: "Bad metadata" }, { status: 400 });
  }

  const admin = await createAdminClient();

  // Идемпотентность: проверяем, не обрабатывали ли уже этот платёж
  const { data: existing } = await admin
    .from("transactions")
    .select("id")
    .eq("stripe_payment_id", session.id)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ received: true }); // уже обработано
  }

  // Записываем транзакцию
  await admin.from("transactions").insert({
    user_id: userId,
    amount: amountCents,
    stripe_payment_id: session.id,
    status: "completed",
  });

  // Пополняем баланс (атомарно через rpc или простым update с инкрементом)
  const { error } = await admin.rpc("increment_balance", {
    user_id_input: userId,
    amount_input: amountCents,
  });

  if (error) {
    console.error("[webhook] Ошибка пополнения баланса:", error);
    return NextResponse.json({ error: "Ошибка пополнения" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
