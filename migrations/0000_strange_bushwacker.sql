CREATE TABLE "tools" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"base_url" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "tools_tenant_id_pk" PRIMARY KEY("tenant_id","id")
);
