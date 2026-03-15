import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getStripe } from "@/lib/stripe";
import { TOPUP_OPTIONS, MIN_TOPUP_CENTS } from "@/lib/constants";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
    }

    const body = await request.json();
    const amountCents: number = Number(body.amountCents);

    // Валидация суммы
    if (!Number.isInteger(amountCents) || amountCents < MIN_TOPUP_CENTS) {
      return NextResponse.json(
        { error: `Минимальное пополнение — $${MIN_TOPUP_CENTS / 100}` },
        { status: 400 },
      );
    }

    if (!TOPUP_OPTIONS.includes(amountCents)) {
      return NextResponse.json(
        { error: "Недопустимая сумма пополнения" },
        { status: 400 },
      );
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "Пополнение баланса GenAI",
              description: `+$${amountCents / 100} на счёт`,
            },
            unit_amount: amountCents,
          },
          quantity: 1,
        },
      ],
      metadata: {
        userId: user.id,
        amountCents: String(amountCents),
      },
      success_url: `${appUrl}/billing?success=1`,
      cancel_url: `${appUrl}/billing?canceled=1`,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("[/api/billing/create-checkout]", err);
    return NextResponse.json(
      { error: "Ошибка создания сессии оплаты" },
      { status: 500 },
    );
  }
}
