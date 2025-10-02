-- SPDX-License-Identifier: Apache-2.0
-- Copyright 2025 Interaktiv GmbH

CREATE TABLE "tools" (
	"id" text PRIMARY KEY NOT NULL,
	"base_url" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
