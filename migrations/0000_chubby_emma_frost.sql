CREATE TABLE "tools" (
	"id" text PRIMARY KEY NOT NULL,
	"base_url" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
