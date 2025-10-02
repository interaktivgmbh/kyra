// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

#!/usr/bin/env bun

const KEYCLOAK_URL = process.env.KEYCLOAK_URL || "http://localhost:8080";
const ADMIN_USER = process.env.KEYCLOAK_ADMIN || "admin";
const ADMIN_PASSWORD = process.env.KEYCLOAK_ADMIN_PASSWORD || "admin";
const REALM_NAME = process.env.KEYCLOAK_REALM || "kyra";
const CLIENT_ID = process.env.KEYCLOAK_CLIENT || "kyra";

console.log("🚀 Setting up Keycloak...\n");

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

// Create realm
console.log(`📦 Creating realm "${REALM_NAME}"...`);
const realmResponse = await fetch(`${KEYCLOAK_URL}/admin/realms`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({
    realm: REALM_NAME,
    enabled: true,
    displayName: "Kyra",
  }),
});

if (realmResponse.status === 409) {
  console.log(`ℹ️  Realm "${REALM_NAME}" already exists`);
} else if (!realmResponse.ok) {
  console.error("❌ Failed to create realm:", await realmResponse.text());
  process.exit(1);
} else {
  console.log(`✅ Created realm "${REALM_NAME}"`);
}

// Create client
console.log(`\n🔧 Creating client "${CLIENT_ID}"...`);
const clientResponse = await fetch(
  `${KEYCLOAK_URL}/admin/realms/${REALM_NAME}/clients`,
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      clientId: CLIENT_ID,
      enabled: true,
      serviceAccountsEnabled: true,
      standardFlowEnabled: false,
      directAccessGrantsEnabled: false,
      publicClient: false,
      protocol: "openid-connect",
    }),
  }
);

if (clientResponse.status === 409) {
  console.log(`ℹ️  Client "${CLIENT_ID}" already exists`);
} else if (!clientResponse.ok) {
  console.error("❌ Failed to create client:", await clientResponse.text());
  process.exit(1);
} else {
  console.log(`✅ Created client "${CLIENT_ID}"`);
}

// Create or update user
console.log(`\n👤 Setting up user "interaktiv"...`);

// Check if user exists
const existingUsersResponse = await fetch(
  `${KEYCLOAK_URL}/admin/realms/${REALM_NAME}/users?username=interaktiv`,
  {
    headers: { Authorization: `Bearer ${token}` },
  }
);

const existingUsers = await existingUsersResponse.json() as Array<{ id: string }>;

if (existingUsers.length > 0 && existingUsers[0]) {
  // User exists - delete and recreate to ensure clean state
  const userId = existingUsers[0].id;
  console.log(`   Deleting existing user...`);

  await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM_NAME}/users/${userId}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  console.log(`   ✅ Deleted existing user`);
}

// Create user
console.log(`   Creating user...`);
const userResponse = await fetch(
  `${KEYCLOAK_URL}/admin/realms/${REALM_NAME}/users`,
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      username: "interaktiv",
      enabled: true,
      emailVerified: true,
      email: "interaktiv@example.com",
      firstName: "Interaktiv",
      lastName: "User",
      credentials: [
        {
          type: "password",
          value: "1nterakt1v",
          temporary: false,
        },
      ],
      requiredActions: [],
    }),
  }
);

if (userResponse.status === 201) {
  console.log(`✅ Created user "interaktiv"`);
} else if (!userResponse.ok) {
  console.error("❌ Failed to create user:", await userResponse.text());
  process.exit(1);
}

// Get client secret
console.log("\n🔑 Retrieving client secret...");
const clientsResponse = await fetch(
  `${KEYCLOAK_URL}/admin/realms/${REALM_NAME}/clients?clientId=${CLIENT_ID}`,
  {
    headers: { Authorization: `Bearer ${token}` },
  }
);

if (!clientsResponse.ok) {
  console.error("❌ Failed to get client:", await clientsResponse.text());
  process.exit(1);
}

const clients = await clientsResponse.json() as Array<{ id: string }>;
if (clients.length === 0) {
  console.error("❌ Client not found");
  process.exit(1);
}

const client = clients[0];
if (!client) {
  console.error("❌ Client array is empty");
  process.exit(1);
}
const secretResponse = await fetch(
  `${KEYCLOAK_URL}/admin/realms/${REALM_NAME}/clients/${client.id}/client-secret`,
  {
    headers: { Authorization: `Bearer ${token}` },
  }
);

if (!secretResponse.ok) {
  console.error("❌ Failed to get client secret:", await secretResponse.text());
  process.exit(1);
}

const secretData = await secretResponse.json() as { value: string };
const clientSecret = secretData.value;

console.log("\n✅ Keycloak setup complete!\n");
console.log("Service Client Configuration:");
console.log(`  Realm: ${REALM_NAME}`);
console.log(`  Client ID: ${CLIENT_ID}`);
console.log(`  Client Secret: ${clientSecret}`);
console.log(`\nToken endpoint: ${KEYCLOAK_URL}/realms/${REALM_NAME}/protocol/openid-connect/token`);
console.log(`\nTo get a service token:`);
console.log(`curl -X POST ${KEYCLOAK_URL}/realms/${REALM_NAME}/protocol/openid-connect/token \\`);
console.log(`  -d "grant_type=client_credentials" \\`);
console.log(`  -d "client_id=${CLIENT_ID}" \\`);
console.log(`  -d "client_secret=${clientSecret}"`);

console.log(`\n\nUser Credentials:`);
console.log(`  Username: interaktiv`);
console.log(`  Password: 1nterakt1v`);

console.log(`\n\nFrontend Client Registration:`);
console.log(`  Frontends should register themselves using scripts/register-frontend-client.ts`);
console.log(`  Example:`);
console.log(`    CLIENT_ID=my-app FRONTEND_URL=http://localhost:5174 bun run scripts/register-frontend-client.ts`);
