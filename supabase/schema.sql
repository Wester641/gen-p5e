-- ============================================================
-- Image Generation Platform — Supabase Schema
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. USERS (профили пользователей, привязаны к auth.users)
-- ============================================================
CREATE TABLE public.users (
  id         UUID    REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email      TEXT    NOT NULL,
  balance    INTEGER NOT NULL DEFAULT 0, -- баланс в центах (cents)
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users: select own"
  ON public.users FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "users: update own"
  ON public.users FOR UPDATE
  USING (auth.uid() = id);

-- Сервисный ключ (webhook Stripe) может писать без ограничений
-- Это применяется через service_role key на сервере, RLS обходится автоматически

-- ============================================================
-- 2. GENERATIONS (история генераций)
-- ============================================================
CREATE TABLE public.generations (
  id         UUID    DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id    UUID    REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  model      TEXT    NOT NULL,              -- идентификатор модели
  prompt     TEXT    NOT NULL,
  image_url  TEXT,                          -- URL в Supabase Storage
  cost       INTEGER NOT NULL,             -- стоимость в центах
  status     TEXT    NOT NULL DEFAULT 'pending', -- pending | done | failed
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.generations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "generations: select own"
  ON public.generations FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "generations: insert own"
  ON public.generations FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "generations: update own"
  ON public.generations FOR UPDATE
  USING (auth.uid() = user_id);

-- Индекс для быстрой выборки истории
CREATE INDEX generations_user_id_created_at_idx
  ON public.generations (user_id, created_at DESC);

-- ============================================================
-- 3. TRANSACTIONS (история пополнений)
-- ============================================================
CREATE TABLE public.transactions (
  id                UUID    DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id           UUID    REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  amount            INTEGER NOT NULL,       -- сумма в центах
  stripe_payment_id TEXT    UNIQUE,         -- Stripe PaymentIntent / Session ID
  status            TEXT    NOT NULL DEFAULT 'pending', -- pending | completed | failed
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "transactions: select own"
  ON public.transactions FOR SELECT
  USING (auth.uid() = user_id);

CREATE INDEX transactions_user_id_idx
  ON public.transactions (user_id, created_at DESC);

-- ============================================================
-- 4. TRIGGER: авто-создание профиля при регистрации
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, email)
  VALUES (NEW.id, NEW.email);
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- 5. ФУНКЦИЯ: атомарное пополнение баланса (вызывается из webhook)
-- ============================================================
CREATE OR REPLACE FUNCTION public.increment_balance(
  user_id_input UUID,
  amount_input  INTEGER
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.users
  SET balance = balance + amount_input
  WHERE id = user_id_input;
END;
$$;

-- ============================================================
-- 6. SUPABASE STORAGE: бакет для изображений
-- ============================================================
-- Выполни в Supabase Dashboard → Storage → New bucket
-- Или через SQL:
INSERT INTO storage.buckets (id, name, public)
VALUES ('generated-images', 'generated-images', true)
ON CONFLICT DO NOTHING;

CREATE POLICY "anyone can view images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'generated-images');

CREATE POLICY "authenticated users can upload"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'generated-images'
    AND auth.role() = 'authenticated'
  );
