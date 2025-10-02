// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

#!/usr/bin/env bun

/**
 * Keycloak Frontend Client Registration Script
 *
 * This script can be copied to any frontend repository to self-register
 * a Keycloak client for OAuth2/OIDC authentication.
 *
 * Usage:
 *   1. Copy this script to your frontend repo
 *   2. Set environment variables or edit the constants below
 *   3. Run: bun run register-keycloak-client.ts
 *
 * Environment Variables:
 *   KEYCLOAK_URL              - Keycloak server URL (default: http://localhost:8080)
 *   KEYCLOAK_ADMIN            - Keycloak admin username (default: admin)
 *   KEYCLOAK_ADMIN_PASSWORD   - Keycloak admin password (default: admin)
 *   KEYCLOAK_REALM            - Keycloak realm name (default: kyra)
 *   CLIENT_ID                 - Your client ID (required)
 *   FRONTEND_URL              - Your frontend URL (required, e.g., http://localhost:5174)
 */

// Configuration
const KEYCLOAK_URL = process.env.KEYCLOAK_URL || "http://localhost:8080";
const ADMIN_USER = process.env.KEYCLOAK_ADMIN || "admin";
const ADMIN_PASSWORD = process.env.KEYCLOAK_ADMIN_PASSWORD || "admin";
const REALM_NAME = process.env.KEYCLOAK_REALM || "kyra";

// Client configuration (customize these)
const CLIENT_ID = process.env.CLIENT_ID;
const FRONTEND_URL = process.env.FRONTEND_URL;

// Validation
if (!CLIENT_ID) {
  console.error("❌ CLIENT_ID environment variable is required");
  console.error("   Example: CLIENT_ID=my-frontend-app bun run register-keycloak-client.ts");
  process.exit(1);
}

if (!FRONTEND_URL) {
  console.error("❌ FRONTEND_URL environment variable is required");
  console.error("   Example: FRONTEND_URL=http://localhost:5174 bun run register-keycloak-client.ts");
  process.exit(1);
}

console.log("🚀 Registering frontend client in Keycloak...\n");
console.log(`Client ID: ${CLIENT_ID}`);
console.log(`Frontend URL: ${FRONTEND_URL}`);
console.log(`Keycloak URL: ${KEYCLOAK_URL}`);
console.log(`Realm: ${REALM_NAME}\n`);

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

// Create or update client
console.log(`🔧 Registering client "${CLIENT_ID}"...`);

const clientConfig = {
  clientId: CLIENT_ID,
  enabled: true,
  publicClient: true,
  standardFlowEnabled: true,
  directAccessGrantsEnabled: true,
  redirectUris: [`${FRONTEND_URL}/*`],
  webOrigins: [FRONTEND_URL],
  protocol: "openid-connect",
};

// Try to create client
const createResponse = await fetch(
  `${KEYCLOAK_URL}/admin/realms/${REALM_NAME}/clients`,
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(clientConfig),
  }
);

if (createResponse.status === 409) {
  // Client exists - update it
  console.log(`ℹ️  Client "${CLIENT_ID}" already exists`);
  console.log(`   Updating client configuration...`);

  // Get existing client
  const existingClientsResponse = await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM_NAME}/clients?clientId=${CLIENT_ID}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (existingClientsResponse.ok) {
    const clients = await existingClientsResponse.json() as Array<{ id: string }>;
    if (clients.length > 0 && clients[0]) {
      const clientDbId = clients[0].id;

      // Update client
      const updateResponse = await fetch(
        `${KEYCLOAK_URL}/admin/realms/${REALM_NAME}/clients/${clientDbId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(clientConfig),
        }
      );

      if (updateResponse.ok || updateResponse.status === 204) {
        console.log(`   ✅ Updated client configuration`);
      } else {
        console.error("❌ Failed to update client:", await updateResponse.text());
        process.exit(1);
      }
    }
  }
} else if (createResponse.status === 201) {
  console.log(`✅ Created client "${CLIENT_ID}"`);
} else {
  console.error("❌ Failed to create client:", await createResponse.text());
  process.exit(1);
}

console.log("\n✅ Client registration complete!\n");
console.log("Client Configuration:");
console.log(`  Client ID: ${CLIENT_ID}`);
console.log(`  Redirect URI: ${FRONTEND_URL}/*`);
console.log(`  Web Origins: ${FRONTEND_URL}`);
console.log(`  Public Client: true (no secret needed)`);
console.log(`  Flows Enabled: Standard Flow, Direct Access Grants`);

console.log(`\nToken Endpoint:`);
console.log(`  ${KEYCLOAK_URL}/realms/${REALM_NAME}/protocol/openid-connect/token`);

console.log(`\nTo get a user token (Direct Access Grants):`);
console.log(`curl -X POST ${KEYCLOAK_URL}/realms/${REALM_NAME}/protocol/openid-connect/token \\`);
console.log(`  -d "grant_type=password" \\`);
console.log(`  -d "client_id=${CLIENT_ID}" \\`);
console.log(`  -d "username=interaktiv" \\`);
console.log(`  -d "password=1nterakt1v"`);

console.log(`\nFor Standard Flow (Authorization Code):`);
console.log(`  1. Redirect user to: ${KEYCLOAK_URL}/realms/${REALM_NAME}/protocol/openid-connect/auth`);
console.log(`     ?client_id=${CLIENT_ID}`);
console.log(`     &redirect_uri=${encodeURIComponent(FRONTEND_URL)}/callback`);
console.log(`     &response_type=code`);
console.log(`     &scope=openid profile email`);
console.log(`  2. Exchange code for token at token endpoint`);
