-- هفت‌خان backend — initial schema (PostgreSQL 14+; also runs on PGlite for dev/tests)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone         text UNIQUE,
  display_name  text NOT NULL DEFAULT '',
  is_guest      boolean NOT NULL DEFAULT true,
  banned_until  timestamptz,
  strikes       integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);
CREATE INDEX IF NOT EXISTS users_phone_idx ON users (phone) WHERE phone IS NOT NULL;

CREATE TABLE IF NOT EXISTS devices (
  id          bigserial PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id   text NOT NULL,
  platform    text NOT NULL DEFAULT 'android',
  app_version text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, device_id)
);

CREATE TABLE IF NOT EXISTS otp_codes (
  id          bigserial PRIMARY KEY,
  phone       text NOT NULL,
  code_hash   text NOT NULL,
  attempts    integer NOT NULL DEFAULT 0,
  consumed_at timestamptz,
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  ip          text NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS otp_phone_idx ON otp_codes (phone, created_at DESC);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          bigserial PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz,
  replaced_by bigint,
  created_at  timestamptz NOT NULL DEFAULT now(),
  user_agent  text NOT NULL DEFAULT '',
  ip          text NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS refresh_user_idx ON refresh_tokens (user_id, revoked_at);

CREATE TABLE IF NOT EXISTS saves (
  user_id    uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  revision   integer NOT NULL DEFAULT 0,
  data       jsonb NOT NULL,
  checksum   text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS scores (
  id          bigserial PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score       integer NOT NULL,
  dist        integer NOT NULL,
  khan        smallint NOT NULL,
  coins       integer NOT NULL DEFAULT 0,
  duration_s  integer NOT NULL,
  won         boolean NOT NULL DEFAULT false,
  lap         smallint NOT NULL DEFAULT 0,
  week        date NOT NULL,
  validated   boolean NOT NULL DEFAULT true,
  reject_reason text,
  payload     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS scores_week_idx ON scores (week, score DESC);
CREATE INDEX IF NOT EXISTS scores_user_idx ON scores (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS scores_all_idx ON scores (score DESC) WHERE validated;

CREATE TABLE IF NOT EXISTS products (
  sku          text PRIMARY KEY,
  kind         text NOT NULL,              -- coins | gems | remove_ads | bundle
  title        text NOT NULL,
  amount       integer NOT NULL,           -- quantity of coins/gems (1 for others)
  currency     text NOT NULL DEFAULT 'gems',
  price_toman  integer NOT NULL,
  active       boolean NOT NULL DEFAULT true,
  sort_order   integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sku           text NOT NULL REFERENCES products(sku),
  provider      text NOT NULL,             -- zarinpal | bazaar
  status        text NOT NULL DEFAULT 'pending',  -- pending | paid | failed | refunded
  amount_toman  integer NOT NULL,
  authority     text UNIQUE,
  ref_id        text UNIQUE,
  idempotency_key text UNIQUE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  paid_at       timestamptz,
  payload       jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS orders_user_idx ON orders (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS wallet_ledger (
  id         bigserial PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  currency   text NOT NULL,                -- gems | coins
  delta      integer NOT NULL,
  reason     text NOT NULL,                -- purchase | reward | admin | consume
  ref        text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ledger_ref_idx ON wallet_ledger (user_id, currency, reason, ref);
CREATE INDEX IF NOT EXISTS ledger_user_idx ON wallet_ledger (user_id, currency);

CREATE TABLE IF NOT EXISTS purchases (
  id          bigserial PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider    text NOT NULL,
  token       text NOT NULL UNIQUE,        -- bazaar purchase token / zarinpal authority
  sku         text NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now(),
  payload     jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS telemetry (
  id         bigserial PRIMARY KEY,
  user_id    uuid,
  name       text NOT NULL,
  data       jsonb NOT NULL DEFAULT '{}'::jsonb,
  ts         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS telemetry_name_ts_idx ON telemetry (name, ts DESC);

CREATE TABLE IF NOT EXISTS anti_cheat_events (
  id         bigserial PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason     text NOT NULL,
  detail     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
