import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_users_role" AS ENUM('admin');
  CREATE TYPE "public"."enum_announcements_source_language" AS ENUM('tr', 'ru');
  CREATE TYPE "public"."enum_contacts_category" AS ENUM('management', 'security', 'emergency', 'utilities');
  CREATE TYPE "public"."enum_demo_tickets_category" AS ENUM('lighting', 'plumbing', 'elevator', 'cleaning', 'other');
  CREATE TYPE "public"."enum_demo_tickets_source_language" AS ENUM('tr', 'ru');
  CREATE TYPE "public"."enum_demo_tickets_preset_photo_id" AS ENUM('lamp', 'leak', 'elevator', 'trash');
  CREATE TYPE "public"."enum_demo_tickets_status" AS ENUM('RECEIVED', 'IN_PROGRESS', 'RESPONDED', 'CLOSED');
  CREATE TYPE "public"."enum_pilot_requests_pilot_tier" AS ENUM('PAID', 'DISCUSS');
  CREATE TYPE "public"."enum_pilot_requests_notification_status" AS ENUM('PENDING', 'SENT', 'FAILED');
  CREATE TYPE "public"."enum_telemetry_events_role_mode" AS ENUM('landing', 'resident', 'management');
  CREATE TYPE "public"."enum_telemetry_events_event_name" AS ENUM('demo_opened', 'language_changed', 'contact_opened', 'announcement_opened', 'issue_form_started', 'issue_form_completed', 'ticket_status_opened', 'ticket_status_opened_after_reply', 'management_mode_opened', 'ticket_replied', 'ticket_status_changed', 'announcement_created', 'fake_door_clicked', 'pilot_form_started', 'pilot_form_completed', 'paid_pilot_selected');
  CREATE TYPE "public"."enum_telemetry_events_language" AS ENUM('ru', 'tr');
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"role" "enum_users_role" DEFAULT 'admin' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "announcements" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"sandbox_session_id" varchar,
  	"is_seed" boolean DEFAULT false NOT NULL,
  	"title_tr" varchar,
  	"title_ru" varchar,
  	"body_tr" varchar,
  	"body_ru" varchar,
  	"source_language" "enum_announcements_source_language" DEFAULT 'tr' NOT NULL,
  	"is_machine_translated" boolean DEFAULT false NOT NULL,
  	"is_emergency" boolean DEFAULT false NOT NULL,
  	"published_at" timestamp(3) with time zone NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"session_expires_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "contacts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"category" "enum_contacts_category" NOT NULL,
  	"name_tr" varchar NOT NULL,
  	"name_ru" varchar NOT NULL,
  	"phone" varchar NOT NULL,
  	"working_hours_tr" varchar NOT NULL,
  	"working_hours_ru" varchar NOT NULL,
  	"is_emergency" boolean DEFAULT false NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "demo_tickets" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"ticket_token" varchar NOT NULL,
  	"sandbox_session_id" varchar,
  	"is_seed" boolean DEFAULT false NOT NULL,
  	"seed_source_token" varchar,
  	"category" "enum_demo_tickets_category" NOT NULL,
  	"location" varchar NOT NULL,
  	"description_tr" varchar,
  	"description_ru" varchar,
  	"source_language" "enum_demo_tickets_source_language" DEFAULT 'ru' NOT NULL,
  	"preset_photo_id" "enum_demo_tickets_preset_photo_id",
  	"status" "enum_demo_tickets_status" DEFAULT 'RECEIVED' NOT NULL,
  	"public_reply_tr" varchar,
  	"public_reply_ru" varchar,
  	"is_reply_machine_translated" boolean DEFAULT false NOT NULL,
  	"session_expires_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "pilot_requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"reference_id" varchar NOT NULL,
  	"company_or_complex_name" varchar NOT NULL,
  	"city" varchar NOT NULL,
  	"object_count" numeric NOT NULL,
  	"unit_count" numeric NOT NULL,
  	"required_languages" varchar NOT NULL,
  	"has_dedicated_operator" boolean DEFAULT false NOT NULL,
  	"current_tool" varchar NOT NULL,
  	"needs_whatsapp_bridge" boolean DEFAULT false NOT NULL,
  	"primary_pain" varchar,
  	"decision_maker_role" varchar NOT NULL,
  	"pilot_tier" "enum_pilot_requests_pilot_tier" NOT NULL,
  	"contact_name" varchar NOT NULL,
  	"contact_phone_or_email" varchar NOT NULL,
  	"kvkk_notice_version" varchar NOT NULL,
  	"kvkk_notice_accepted_at" timestamp(3) with time zone NOT NULL,
  	"source_ip_hash" varchar,
  	"notification_status" "enum_pilot_requests_notification_status" DEFAULT 'PENDING' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "telemetry_events" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"sandbox_session_hash" varchar NOT NULL,
  	"role_mode" "enum_telemetry_events_role_mode" NOT NULL,
  	"event_name" "enum_telemetry_events_event_name" NOT NULL,
  	"language" "enum_telemetry_events_language" NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"announcements_id" integer,
  	"contacts_id" integer,
  	"demo_tickets_id" integer,
  	"pilot_requests_id" integer,
  	"telemetry_events_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_announcements_fk" FOREIGN KEY ("announcements_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_contacts_fk" FOREIGN KEY ("contacts_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_demo_tickets_fk" FOREIGN KEY ("demo_tickets_id") REFERENCES "public"."demo_tickets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pilot_requests_fk" FOREIGN KEY ("pilot_requests_id") REFERENCES "public"."pilot_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_telemetry_events_fk" FOREIGN KEY ("telemetry_events_id") REFERENCES "public"."telemetry_events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE INDEX "announcements_sandbox_session_id_idx" ON "announcements" USING btree ("sandbox_session_id");
  CREATE INDEX "announcements_is_seed_idx" ON "announcements" USING btree ("is_seed");
  CREATE INDEX "announcements_expires_at_idx" ON "announcements" USING btree ("expires_at");
  CREATE INDEX "announcements_session_expires_at_idx" ON "announcements" USING btree ("session_expires_at");
  CREATE INDEX "announcements_updated_at_idx" ON "announcements" USING btree ("updated_at");
  CREATE INDEX "announcements_created_at_idx" ON "announcements" USING btree ("created_at");
  CREATE INDEX "contacts_updated_at_idx" ON "contacts" USING btree ("updated_at");
  CREATE INDEX "contacts_created_at_idx" ON "contacts" USING btree ("created_at");
  CREATE UNIQUE INDEX "demo_tickets_ticket_token_idx" ON "demo_tickets" USING btree ("ticket_token");
  CREATE INDEX "demo_tickets_sandbox_session_id_idx" ON "demo_tickets" USING btree ("sandbox_session_id");
  CREATE INDEX "demo_tickets_is_seed_idx" ON "demo_tickets" USING btree ("is_seed");
  CREATE INDEX "demo_tickets_seed_source_token_idx" ON "demo_tickets" USING btree ("seed_source_token");
  CREATE INDEX "demo_tickets_status_idx" ON "demo_tickets" USING btree ("status");
  CREATE INDEX "demo_tickets_session_expires_at_idx" ON "demo_tickets" USING btree ("session_expires_at");
  CREATE INDEX "demo_tickets_updated_at_idx" ON "demo_tickets" USING btree ("updated_at");
  CREATE INDEX "demo_tickets_created_at_idx" ON "demo_tickets" USING btree ("created_at");
  CREATE UNIQUE INDEX "pilot_requests_reference_id_idx" ON "pilot_requests" USING btree ("reference_id");
  CREATE INDEX "pilot_requests_updated_at_idx" ON "pilot_requests" USING btree ("updated_at");
  CREATE INDEX "pilot_requests_created_at_idx" ON "pilot_requests" USING btree ("created_at");
  CREATE INDEX "telemetry_events_sandbox_session_hash_idx" ON "telemetry_events" USING btree ("sandbox_session_hash");
  CREATE INDEX "telemetry_events_updated_at_idx" ON "telemetry_events" USING btree ("updated_at");
  CREATE INDEX "telemetry_events_created_at_idx" ON "telemetry_events" USING btree ("created_at");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_announcements_id_idx" ON "payload_locked_documents_rels" USING btree ("announcements_id");
  CREATE INDEX "payload_locked_documents_rels_contacts_id_idx" ON "payload_locked_documents_rels" USING btree ("contacts_id");
  CREATE INDEX "payload_locked_documents_rels_demo_tickets_id_idx" ON "payload_locked_documents_rels" USING btree ("demo_tickets_id");
  CREATE INDEX "payload_locked_documents_rels_pilot_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("pilot_requests_id");
  CREATE INDEX "payload_locked_documents_rels_telemetry_events_id_idx" ON "payload_locked_documents_rels" USING btree ("telemetry_events_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "announcements" CASCADE;
  DROP TABLE "contacts" CASCADE;
  DROP TABLE "demo_tickets" CASCADE;
  DROP TABLE "pilot_requests" CASCADE;
  DROP TABLE "telemetry_events" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TYPE "public"."enum_users_role";
  DROP TYPE "public"."enum_announcements_source_language";
  DROP TYPE "public"."enum_contacts_category";
  DROP TYPE "public"."enum_demo_tickets_category";
  DROP TYPE "public"."enum_demo_tickets_source_language";
  DROP TYPE "public"."enum_demo_tickets_preset_photo_id";
  DROP TYPE "public"."enum_demo_tickets_status";
  DROP TYPE "public"."enum_pilot_requests_pilot_tier";
  DROP TYPE "public"."enum_pilot_requests_notification_status";
  DROP TYPE "public"."enum_telemetry_events_role_mode";
  DROP TYPE "public"."enum_telemetry_events_event_name";
  DROP TYPE "public"."enum_telemetry_events_language";`)
}
