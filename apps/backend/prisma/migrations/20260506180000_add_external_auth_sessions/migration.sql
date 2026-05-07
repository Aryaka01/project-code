CREATE TABLE IF NOT EXISTS "external_auth_sessions" (
  "id" BIGSERIAL NOT NULL,
  "user_id" BIGINT NOT NULL,
  "provider" VARCHAR(50) NOT NULL,
  "external_username" VARCHAR(255),
  "access_token" TEXT,
  "refresh_token" TEXT,
  "token_type" VARCHAR(50),
  "scope" VARCHAR(255),
  "access_token_expires_at" TIMESTAMPTZ(6),
  "refresh_token_expires_at" TIMESTAMPTZ(6),
  "last_validated_at" TIMESTAMPTZ(6),
  "revoked_at" TIMESTAMPTZ(6),
  "raw_token_payload" JSONB,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "external_auth_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "external_auth_sessions_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_external_auth_sessions_user_provider"
  ON "external_auth_sessions"("user_id", "provider");

CREATE INDEX IF NOT EXISTS "idx_external_auth_sessions_provider"
  ON "external_auth_sessions"("provider");

CREATE INDEX IF NOT EXISTS "idx_external_auth_sessions_external_username"
  ON "external_auth_sessions"("external_username");
