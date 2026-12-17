-- Migration 0089: Checklist backdate/edit revisions and per-user notification read states

CREATE TABLE IF NOT EXISTS "checklist_revisions" (
  "id" serial PRIMARY KEY NOT NULL,
  "entry_id" integer NOT NULL REFERENCES "checklist_entries"("id") ON DELETE CASCADE,
  "site_id" integer NOT NULL REFERENCES "sites"("id") ON DELETE CASCADE,
  "check_date" text NOT NULL,
  "action_type" text NOT NULL,
  "edited_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "edited_by_username" text NOT NULL,
  "is_backdated" boolean DEFAULT false NOT NULL,
  "password_verified" boolean DEFAULT false NOT NULL,
  "reason" text,
  "changes_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "checklist_revisions_site_date_idx"
  ON "checklist_revisions" ("site_id", "check_date");

CREATE INDEX IF NOT EXISTS "checklist_revisions_entry_created_idx"
  ON "checklist_revisions" ("entry_id", "created_at" DESC);

CREATE TABLE IF NOT EXISTS "notification_reads" (
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "notification_key" text NOT NULL,
  "read_at" timestamp DEFAULT now() NOT NULL,
  PRIMARY KEY ("user_id", "notification_key")
);
