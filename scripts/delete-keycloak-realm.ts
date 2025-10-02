// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

#!/usr/bin/env bun

const KEYCLOAK_URL = process.env.KEYCLOAK_URL || "http://localhost:8080";
const ADMIN_USER = process.env.KEYCLOAK_ADMIN || "admin";
const ADMIN_PASSWORD = process.env.KEYCLOAK_ADMIN_PASSWORD || "admin";
const REALM_NAME = process.env.KEYCLOAK_REALM || "kyra";

console.log("🗑️  Deleting Keycloak realm...\n");
console.log(`⚠️  WARNING: This will delete realm "${REALM_NAME}" and ALL its data!`);
console.log("   This includes all clients, users, roles, and sessions.\n");

// Wait for Keycloak to be ready
console.log("⏳ Waiting for Keycloak to be ready...");
for (let i = 0; i < 30; i++) {
  try {
    const response = await fetch(`${KEYCLOAK_URL}/realms/master/.well-known/openid-configuration`);
    if (response.ok) {
      console.log("✅ Keycloak is ready\n");
      break;
    }
  } catch {
    // Retry
  }
  if (i === 29) {
    console.error("❌ Keycloak not ready after 30 attempts");
    process.exit(1);
  }
  await new Promise(resolve => setTimeout(resolve, 1000));
}

// Get admin token
console.log("🔑 Getting admin token...");
const tokenResponse = await fetch(
  `${KEYCLOAK_URL}/realms/master/protocol/openid-connect/token`,
  {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "password",
      client_id: "admin-cli",
      username: ADMIN_USER,
      password: ADMIN_PASSWORD,
    }),
  }
);

if (!tokenResponse.ok) {
  console.error("❌ Failed to get admin token:", await tokenResponse.text());
  process.exit(1);
}

const tokenData = await tokenResponse.json() as { access_token: string };
const token = tokenData.access_token;
console.log("✅ Got admin token\n");

// Check if realm exists
console.log(`🔍 Checking if realm "${REALM_NAME}" exists...`);
const checkResponse = await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM_NAME}`, {
  headers: { Authorization: `Bearer ${token}` },
});

if (checkResponse.status === 404) {
  console.log(`ℹ️  Realm "${REALM_NAME}" does not exist. Nothing to delete.`);
  process.exit(0);
}

if (!checkResponse.ok) {
  console.error("❌ Failed to check realm:", await checkResponse.text());
  process.exit(1);
}

console.log(`✅ Realm "${REALM_NAME}" exists\n`);

// Delete realm
console.log(`🗑️  Deleting realm "${REALM_NAME}"...`);
const deleteResponse = await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM_NAME}`, {
  method: "DELETE",
  headers: { Authorization: `Bearer ${token}` },
});

if (!deleteResponse.ok) {
  console.error("❌ Failed to delete realm:", await deleteResponse.text());
  process.exit(1);
}

console.log(`✅ Realm "${REALM_NAME}" deleted successfully!\n`);
console.log("Note: You can recreate it by running:");
console.log("  bun run scripts/setup-keycloak.ts");
