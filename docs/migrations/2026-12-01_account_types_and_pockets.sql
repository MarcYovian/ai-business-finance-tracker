-- Migration: 2026-12-01_account_types_and_pockets.sql
-- Date: 2026-12-01
-- Purpose:
--   1. Introduce user-scoped `public.account_types` master data with RLS and default seeding.
--   2. Update `handle_new_user()` and `handle_new_user_confirmed()` triggers and backfill existing users.
--   3. Extend `public.fund_sources` for `account_type_id` and 2-level multi-pocket hierarchy (`parent_id`, `target_amount`, `pocket_kind`).
--   4. Add `validate_fund_source_hierarchy()` trigger to enforce ownership and max depth = 2.
--   5. Fix ownership verification and income fund resolution in `create_transaction_and_update_balance` and `update_transaction_and_update_balance`.

-- 1. Create public.account_types table & RLS
CREATE TABLE IF NOT EXISTS public.account_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  icon text DEFAULT 'wallet',
  color text DEFAULT '#65a30d',
  is_default boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, code),
  UNIQUE (user_id, name)
);

ALTER TABLE public.account_types ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own account types" ON public.account_types;
CREATE POLICY "Users can manage own account types"
  ON public.account_types
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 2. Seed default account types per user
CREATE OR REPLACE FUNCTION public.seed_default_account_types(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Unauthorized: cannot seed account types for another user';
  END IF;

  INSERT INTO public.account_types (user_id, code, name, icon, color, is_default, sort_order)
  VALUES
    (p_user_id, 'bank', 'Bank', 'landmark', '#529E42', true, 1),
    (p_user_id, 'wallet', 'E-Wallet', 'wallet', '#9353D3', true, 2),
    (p_user_id, 'cash', 'Cash', 'banknote', '#84CC16', true, 3),
    (p_user_id, 'credit_card', 'Credit Card', 'credit-card', '#F59E0B', true, 4),
    (p_user_id, 'other', 'Other', 'circle-dot', '#64748B', true, 5)
  ON CONFLICT (user_id, code) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.seed_default_account_types(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seed_default_account_types(uuid) TO authenticated, service_role;

-- 3. Update handle_new_user() trigger function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_profiles (user_id, display_name)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1))
  )
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_preferences (user_id)
  VALUES (new.id)
  ON CONFLICT (user_id) DO NOTHING;

  PERFORM public.seed_default_account_types(new.id);

  RETURN new;
END;
$$;

-- 4. Update handle_new_user_confirmed() trigger function
CREATE OR REPLACE FUNCTION public.handle_new_user_confirmed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL THEN
    PERFORM public.seed_default_categories(NEW.id);
    PERFORM public.seed_default_account_types(NEW.id);
  END IF;

  RETURN NEW;
END;
$$;

-- 5. Backfill default account types for existing users
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT id FROM auth.users LOOP
    PERFORM public.seed_default_account_types(r.id);
  END LOOP;
END $$;

-- 6. Alter public.fund_sources for account_types and multi-pocket hierarchy
ALTER TABLE public.fund_sources DROP CONSTRAINT IF EXISTS fund_sources_type_check;

ALTER TABLE public.fund_sources
  ADD COLUMN IF NOT EXISTS account_type_id uuid REFERENCES public.account_types(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS parent_id uuid REFERENCES public.fund_sources(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS target_amount bigint DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS pocket_kind text DEFAULT NULL;

-- Backfill account_type_id on existing fund_sources rows
UPDATE public.fund_sources fs
SET account_type_id = COALESCE(
  (
    SELECT at.id
    FROM public.account_types at
    WHERE at.user_id = fs.user_id
      AND at.code = CASE
        WHEN fs.type = 'e-wallet' THEN 'wallet'
        WHEN fs.type IS NULL OR btrim(fs.type) = '' THEN 'other'
        ELSE fs.type
      END
    LIMIT 1
  ),
  (
    SELECT at.id
    FROM public.account_types at
    WHERE at.user_id = fs.user_id
      AND at.code = 'other'
    LIMIT 1
  )
)
WHERE fs.account_type_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_fund_sources_parent_id ON public.fund_sources (parent_id);
CREATE INDEX IF NOT EXISTS idx_fund_sources_account_type_id ON public.fund_sources (account_type_id);

-- 7. Trigger function to validate fund_sources hierarchy and account_type_id ownership
CREATE OR REPLACE FUNCTION public.validate_fund_source_hierarchy()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  parent_row record;
  v_account_type_user_id uuid;
BEGIN
  IF NEW.parent_id IS NOT NULL THEN
    IF NEW.id IS NOT NULL AND NEW.parent_id = NEW.id THEN
      RAISE EXCEPTION 'A fund source cannot be its own parent';
    END IF;

    SELECT user_id, parent_id, account_type_id, type
    INTO parent_row
    FROM public.fund_sources
    WHERE id = NEW.parent_id;

    IF NOT FOUND OR parent_row.user_id <> NEW.user_id THEN
      RAISE EXCEPTION 'Invalid parent_id: parent fund source not found or belongs to another user';
    END IF;

    IF parent_row.parent_id IS NOT NULL THEN
      RAISE EXCEPTION 'Maximum hierarchy depth exceeded: a pocket cannot have sub-pockets';
    END IF;

    IF TG_OP = 'UPDATE' AND EXISTS (SELECT 1 FROM public.fund_sources WHERE parent_id = NEW.id) THEN
      RAISE EXCEPTION 'Maximum hierarchy depth exceeded: an account with existing pockets cannot become a pocket';
    END IF;

    IF NEW.account_type_id IS NULL THEN
      NEW.account_type_id := parent_row.account_type_id;
      NEW.type := parent_row.type;
    END IF;
  END IF;

  IF NEW.account_type_id IS NOT NULL THEN
    SELECT user_id
    INTO v_account_type_user_id
    FROM public.account_types
    WHERE id = NEW.account_type_id;

    IF NOT FOUND OR v_account_type_user_id <> NEW.user_id THEN
      RAISE EXCEPTION 'Invalid account_type_id: account type not found or belongs to another user';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_fund_source_hierarchy ON public.fund_sources;
CREATE TRIGGER trg_validate_fund_source_hierarchy
  BEFORE INSERT OR UPDATE ON public.fund_sources
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_fund_source_hierarchy();

-- 8. Update create_transaction_and_update_balance RPC
CREATE OR REPLACE FUNCTION public.create_transaction_and_update_balance(
  p_description text,
  p_amount bigint,
  p_type text,
  p_transaction_date timestamp with time zone,
  p_user_id uuid,
  p_category_id uuid DEFAULT NULL::uuid,
  p_source_fund_id uuid DEFAULT NULL::uuid,
  p_destination_fund_id uuid DEFAULT NULL::uuid,
  p_fee bigint DEFAULT 0
)
RETURNS transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_source_id uuid;
  v_dest_id uuid;
  new_transaction transactions;
BEGIN
  v_user_id := COALESCE(auth.uid(), p_user_id);

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated: user_id is required';
  END IF;

  IF p_source_fund_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.fund_sources WHERE id = p_source_fund_id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Unauthorized: source fund source not found or belongs to another user';
  END IF;

  IF p_destination_fund_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.fund_sources WHERE id = p_destination_fund_id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Unauthorized: destination fund source not found or belongs to another user';
  END IF;

  IF p_type = 'income' THEN
    v_source_id := COALESCE(p_source_fund_id, p_destination_fund_id);
    v_dest_id := NULL;
  ELSIF p_type = 'expense' THEN
    v_source_id := p_source_fund_id;
    v_dest_id := NULL;
  ELSE
    v_source_id := p_source_fund_id;
    v_dest_id := p_destination_fund_id;
  END IF;

  INSERT INTO public.transactions (
    description,
    amount,
    type,
    transaction_date,
    user_id,
    category_id,
    source_fund_id,
    destination_fund_id
  )
  VALUES (
    p_description,
    p_amount,
    p_type,
    p_transaction_date,
    v_user_id,
    p_category_id,
    v_source_id,
    v_dest_id
  )
  RETURNING * INTO new_transaction;

  IF p_type = 'income' THEN
    IF v_source_id IS NOT NULL THEN
      UPDATE public.fund_sources
      SET balance = balance + p_amount,
          updated_at = now()
      WHERE id = v_source_id
        AND user_id = v_user_id;
    END IF;
  ELSIF p_type = 'expense' THEN
    IF v_source_id IS NOT NULL THEN
      UPDATE public.fund_sources
      SET balance = balance - p_amount,
          updated_at = now()
      WHERE id = v_source_id
        AND user_id = v_user_id;
    END IF;
  ELSE
    IF v_source_id IS NOT NULL THEN
      UPDATE public.fund_sources
      SET balance = balance - (p_amount + COALESCE(p_fee, 0)),
          updated_at = now()
      WHERE id = v_source_id
        AND user_id = v_user_id;
    END IF;

    IF v_dest_id IS NOT NULL THEN
      UPDATE public.fund_sources
      SET balance = balance + p_amount,
          updated_at = now()
      WHERE id = v_dest_id
        AND user_id = v_user_id;
    END IF;

    IF COALESCE(p_fee, 0) > 0 THEN
      INSERT INTO public.transactions (
        description,
        amount,
        type,
        transaction_date,
        user_id,
        category_id,
        source_fund_id,
        parent_transaction_id
      )
      VALUES (
        'Biaya admin untuk transfer',
        p_fee,
        'expense',
        p_transaction_date,
        v_user_id,
        NULL,
        v_source_id,
        new_transaction.id
      );
    END IF;
  END IF;

  RETURN new_transaction;
END;
$$;

-- 9. Update update_transaction_and_update_balance RPC
CREATE OR REPLACE FUNCTION public.update_transaction_and_update_balance(
  p_id uuid,
  p_description text,
  p_amount bigint,
  p_type text,
  p_transaction_date timestamp with time zone,
  p_category_id uuid DEFAULT NULL::uuid,
  p_source_fund_id uuid DEFAULT NULL::uuid,
  p_destination_fund_id uuid DEFAULT NULL::uuid,
  p_fee bigint DEFAULT 0
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  old_tx public.transactions;
  child_fee_rec record;
  v_user_id uuid;
  v_old_income_fund_id uuid;
  v_new_source_id uuid;
  v_new_dest_id uuid;
BEGIN
  SELECT *
  INTO old_tx
  FROM public.transactions
  WHERE id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaction not found';
  END IF;

  IF auth.uid() IS NOT NULL AND old_tx.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Unauthorized: transaction belongs to another user';
  END IF;

  v_user_id := old_tx.user_id;

  IF p_source_fund_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.fund_sources WHERE id = p_source_fund_id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Unauthorized: source fund source not found or belongs to another user';
  END IF;

  IF p_destination_fund_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.fund_sources WHERE id = p_destination_fund_id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Unauthorized: destination fund source not found or belongs to another user';
  END IF;

  -- Revert & delete any existing child fee transactions inline
  FOR child_fee_rec IN
    SELECT id, amount, source_fund_id
    FROM public.transactions
    WHERE parent_transaction_id = p_id
      AND user_id = v_user_id
  LOOP
    IF child_fee_rec.source_fund_id IS NOT NULL THEN
      UPDATE public.fund_sources
      SET balance = balance + child_fee_rec.amount,
          updated_at = now()
      WHERE id = child_fee_rec.source_fund_id
        AND user_id = v_user_id;
    END IF;

    DELETE FROM public.transactions
    WHERE id = child_fee_rec.id
      AND user_id = v_user_id;
  END LOOP;

  -- Revert old transaction balance impact
  v_old_income_fund_id := COALESCE(old_tx.source_fund_id, old_tx.destination_fund_id);

  IF old_tx.type = 'expense' THEN
    IF old_tx.source_fund_id IS NOT NULL THEN
      UPDATE public.fund_sources
      SET balance = balance + old_tx.amount,
          updated_at = now()
      WHERE id = old_tx.source_fund_id
        AND user_id = v_user_id;
    END IF;
  ELSIF old_tx.type = 'income' THEN
    IF v_old_income_fund_id IS NOT NULL THEN
      UPDATE public.fund_sources
      SET balance = balance - old_tx.amount,
          updated_at = now()
      WHERE id = v_old_income_fund_id
        AND user_id = v_user_id;
    END IF;
  ELSE
    IF old_tx.source_fund_id IS NOT NULL THEN
      UPDATE public.fund_sources
      SET balance = balance + old_tx.amount,
          updated_at = now()
      WHERE id = old_tx.source_fund_id
        AND user_id = v_user_id;
    END IF;

    IF old_tx.destination_fund_id IS NOT NULL THEN
      UPDATE public.fund_sources
      SET balance = balance - old_tx.amount,
          updated_at = now()
      WHERE id = old_tx.destination_fund_id
        AND user_id = v_user_id;
    END IF;
  END IF;

  -- Resolve new fund columns
  IF p_type = 'income' THEN
    v_new_source_id := COALESCE(p_source_fund_id, p_destination_fund_id);
    v_new_dest_id := NULL;
  ELSIF p_type = 'expense' THEN
    v_new_source_id := p_source_fund_id;
    v_new_dest_id := NULL;
  ELSE
    v_new_source_id := p_source_fund_id;
    v_new_dest_id := p_destination_fund_id;
  END IF;

  -- Apply new balance impact
  IF p_type = 'expense' THEN
    IF v_new_source_id IS NOT NULL THEN
      UPDATE public.fund_sources
      SET balance = balance - p_amount,
          updated_at = now()
      WHERE id = v_new_source_id
        AND user_id = v_user_id;
    END IF;
  ELSIF p_type = 'income' THEN
    IF v_new_source_id IS NOT NULL THEN
      UPDATE public.fund_sources
      SET balance = balance + p_amount,
          updated_at = now()
      WHERE id = v_new_source_id
        AND user_id = v_user_id;
    END IF;
  ELSE
    IF v_new_source_id IS NOT NULL THEN
      UPDATE public.fund_sources
      SET balance = balance - (p_amount + COALESCE(p_fee, 0)),
          updated_at = now()
      WHERE id = v_new_source_id
        AND user_id = v_user_id;
    END IF;

    IF v_new_dest_id IS NOT NULL THEN
      UPDATE public.fund_sources
      SET balance = balance + p_amount,
          updated_at = now()
      WHERE id = v_new_dest_id
        AND user_id = v_user_id;
    END IF;

    IF COALESCE(p_fee, 0) > 0 THEN
      INSERT INTO public.transactions (
        description,
        amount,
        type,
        transaction_date,
        user_id,
        category_id,
        source_fund_id,
        parent_transaction_id
      )
      VALUES (
        'Biaya admin untuk transfer',
        p_fee,
        'expense',
        p_transaction_date,
        v_user_id,
        NULL,
        v_new_source_id,
        p_id
      );
    END IF;
  END IF;

  -- Update the transaction row
  UPDATE public.transactions
  SET description = p_description,
      amount = p_amount,
      type = p_type,
      transaction_date = p_transaction_date,
      category_id = p_category_id,
      source_fund_id = v_new_source_id,
      destination_fund_id = v_new_dest_id,
      updated_at = now()
  WHERE id = p_id
    AND user_id = v_user_id;
END;
$$;
