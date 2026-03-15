import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { generateImage } from "@/lib/openrouter";
import { MODELS, type ModelId } from "@/lib/constants";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const admin = await createAdminClient();

    // 1. Проверяем авторизацию
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
    }

    const body = await request.json();
    const { prompt, model } = body as { prompt: string; model: ModelId };

    if (!prompt || !model) {
      return NextResponse.json(
        { error: "prompt и model обязательны" },
        { status: 400 },
      );
    }

    if (!MODELS[model]) {
      return NextResponse.json(
        { error: "Неизвестная модель" },
        { status: 400 },
      );
    }

    // Санитизация промпта (базовая защита от injection в логах)
    const sanitizedPrompt = prompt.trim().slice(0, 1000);
    const cost = MODELS[model].price;

    // 2. Получаем баланс пользователя (через admin чтобы видеть актуальные данные)
    const { data: userRow, error: userError } = await admin
      .from("users")
      .select("balance")
      .eq("id", user.id)
      .single();

    if (userError || !userRow) {
      return NextResponse.json(
        { error: "Пользователь не найден" },
        { status: 404 },
      );
    }

    // 3. Проверяем баланс
    if (userRow.balance < cost) {
      return NextResponse.json(
        {
          error: `Недостаточно средств. Нужно ${cost}¢, доступно ${userRow.balance}¢`,
        },
        { status: 402 },
      );
    }

    // 4. Списываем баланс ДО запроса (оптимистичное списание)
    const { error: debitError } = await admin
      .from("users")
      .update({ balance: userRow.balance - cost })
      .eq("id", user.id)
      .eq("balance", userRow.balance); // Optimistic locking: защита от race condition

    if (debitError) {
      return NextResponse.json(
        { error: "Ошибка списания баланса" },
        { status: 500 },
      );
    }

    // 5. Создаём pending-запись в generations
    const { data: generation, error: insertError } = await admin
      .from("generations")
      .insert({
        user_id: user.id,
        model,
        prompt: sanitizedPrompt,
        cost,
        status: "pending",
      })
      .select("id")
      .single();

    if (insertError || !generation) {
      // откат баланса
      await admin
        .from("users")
        .update({ balance: userRow.balance })
        .eq("id", user.id);
      return NextResponse.json(
        { error: "Ошибка создания записи" },
        { status: 500 },
      );
    }

    // 6. Запрашиваем генерацию у OpenRouter
    let imageUrl: string;
    try {
      const result = await generateImage(model, sanitizedPrompt);
      imageUrl = result.imageUrl;
    } catch (openRouterError) {
      // 7. OpenRouter вернул ошибку — возвращаем баланс
      await admin
        .from("users")
        .update({ balance: userRow.balance })
        .eq("id", user.id);

      await admin
        .from("generations")
        .update({ status: "failed" })
        .eq("id", generation.id);

      const message =
        openRouterError instanceof Error
          ? openRouterError.message
          : "Ошибка генерации";
      return NextResponse.json({ error: message }, { status: 502 });
    }

    // 8. Сохраняем изображение в Supabase Storage (если это base64)
    let storedUrl = imageUrl;
    if (imageUrl.startsWith("data:") || !imageUrl.startsWith("http")) {
      const base64Data = imageUrl.replace(/^data:image\/\w+;base64,/, "");
      const buffer = Buffer.from(base64Data, "base64");
      const fileName = `${user.id}/${generation.id}.png`;

      const { error: uploadError } = await admin.storage
        .from("generated-images")
        .upload(fileName, buffer, { contentType: "image/png", upsert: false });

      if (!uploadError) {
        const { data: publicUrlData } = admin.storage
          .from("generated-images")
          .getPublicUrl(fileName);
        storedUrl = publicUrlData.publicUrl;
      }
    }

    // 9. Обновляем запись: done + image_url
    await admin
      .from("generations")
      .update({ status: "done", image_url: storedUrl })
      .eq("id", generation.id);

    return NextResponse.json({
      imageUrl: storedUrl,
      generationId: generation.id,
      cost,
    });
  } catch (err) {
    console.error("[/api/generate]", err);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 },
    );
  }
}
