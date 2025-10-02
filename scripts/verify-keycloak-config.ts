// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

#!/usr/bin/env bun

const KEYCLOAK_URL = process.env.KEYCLOAK_URL || "http://localhost:8080";
const ADMIN_USER = process.env.KEYCLOAK_ADMIN || "admin";
const ADMIN_PASSWORD = process.env.KEYCLOAK_ADMIN_PASSWORD || "admin";
const REALM_NAME = process.env.KEYCLOAK_REALM || "kyra";
const CLIENT_ID = process.env.KEYCLOAK_CLIENT || "kyra";

console.log("🔍 Verifying Keycloak configuration...\n");

// Get admin token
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
  console.error("❌ Failed to get admin token");
  process.exit(1);
}

const tokenData = await tokenResponse.json() as { access_token: string };
const token = tokenData.access_token;

// Get client details
const clientsResponse = await fetch(
  `${KEYCLOAK_URL}/admin/realms/${REALM_NAME}/clients?clientId=${CLIENT_ID}`,
  {
    headers: { Authorization: `Bearer ${token}` },
  }
);

if (!clientsResponse.ok) {
  console.error("❌ Failed to get client");
  process.exit(1);
}

const clients = await clientsResponse.json() as Array<{
  id: string;
  clientId: string;
  enabled: boolean;
  serviceAccountsEnabled: boolean;
  standardFlowEnabled: boolean;
  directAccessGrantsEnabled: boolean;
  publicClient: boolean;
  protocol: string;
}>;

if (clients.length === 0) {
  console.error("❌ Client not found");
  process.exit(1);
}

const client = clients[0];
if (!client) {
  console.error("❌ Client array is empty");
  process.exit(1);
}

console.log(`✅ Client "${CLIENT_ID}" configuration:\n`);
console.log(`  Client ID: ${client.clientId}`);
console.log(`  Enabled: ${client.enabled}`);
console.log(`  Protocol: ${client.protocol}`);
console.log(`  Public Client: ${client.publicClient}`);
console.log(`  Service Accounts Enabled: ${client.serviceAccountsEnabled}`);
console.log(`  Standard Flow Enabled: ${client.standardFlowEnabled}`);
console.log(`  Direct Access Grants Enabled: ${client.directAccessGrantsEnabled}`);

console.log("\n📋 Expected configuration:");
console.log("  ✓ Enabled: true");
console.log("  ✓ Protocol: openid-connect");
console.log("  ✓ Public Client: false (confidential)");
console.log("  ✓ Service Accounts Enabled: true (client credentials flow)");
console.log("  ✓ Standard Flow Enabled: false (no user login)");
console.log("  ✓ Direct Access Grants Enabled: false");

// Verify configuration
const checks = {
  enabled: client.enabled === true,
  protocol: client.protocol === "openid-connect",
  publicClient: client.publicClient === false,
  serviceAccountsEnabled: client.serviceAccountsEnabled === true,
  standardFlowEnabled: client.standardFlowEnabled === false,
  directAccessGrantsEnabled: client.directAccessGrantsEnabled === false,
};

const allPassed = Object.values(checks).every(v => v);

console.log("\n🔍 Verification:");
console.log(`  ${checks.enabled ? "✅" : "❌"} Enabled`);
console.log(`  ${checks.protocol ? "✅" : "❌"} Protocol is openid-connect`);
console.log(`  ${checks.publicClient ? "✅" : "❌"} Confidential client (not public)`);
console.log(`  ${checks.serviceAccountsEnabled ? "✅" : "❌"} Service accounts enabled`);
console.log(`  ${checks.standardFlowEnabled ? "✅" : "❌"} Standard flow disabled`);
console.log(`  ${checks.directAccessGrantsEnabled ? "✅" : "❌"} Direct access grants disabled`);

if (allPassed) {
  console.log("\n✅ All checks passed! Keycloak is configured correctly.");
} else {
  console.log("\n❌ Some checks failed! Please review the configuration.");
  process.exit(1);
}
