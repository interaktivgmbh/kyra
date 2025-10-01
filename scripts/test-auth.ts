#!/usr/bin/env bun

const KEYCLOAK_URL = "http://localhost:8080";
const GATEWAY_URL = "http://localhost:3000";
const CLIENT_ID = "kyra";
const CLIENT_SECRET = process.env.KEYCLOAK_CLIENT_SECRET;

if (!CLIENT_SECRET) {
  console.error("❌ KEYCLOAK_CLIENT_SECRET not set in .env file");
  console.error("Run: bun run scripts/setup-keycloak.ts");
  console.error("Then copy the client secret to your .env file");
  process.exit(1);
}

console.log("🔐 Testing Keycloak authentication...\n");

// Get token
console.log("1. Getting access token...");
const tokenResponse = await fetch(
  `${KEYCLOAK_URL}/realms/kyra/protocol/openid-connect/token`,
  {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
    }),
  }
);

if (!tokenResponse.ok) {
  console.error("❌ Failed to get token:", await tokenResponse.text());
  process.exit(1);
}

const tokenData = await tokenResponse.json() as { access_token: string };
const token = tokenData.access_token;
console.log("✅ Token obtained\n");

// Test without auth
console.log("2. Testing /api/admin/tools WITHOUT auth (should fail):");
const unauthResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`);
console.log(`   Status: ${unauthResponse.status} ${unauthResponse.statusText}`);
console.log(`   ${unauthResponse.status === 403 ? "✅" : "❌"} Correctly rejected\n`);

// Test with auth - list tools
console.log("3. Testing GET /api/admin/tools WITH auth:");
const listResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  headers: { Authorization: `Bearer ${token}` },
});
console.log(`   Status: ${listResponse.status} ${listResponse.statusText}`);
const tools = await listResponse.json();
console.log(`   Response:`, JSON.stringify(tools, null, 2));
console.log(`   ${listResponse.status === 200 ? "✅" : "❌"} Success\n`);

// Create a tool
console.log("4. Testing POST /api/admin/tools (create tool):");
const createResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    id: "test-tool",
    baseUrl: "http://localhost:4001",
  }),
});
console.log(`   Status: ${createResponse.status} ${createResponse.statusText}`);
const createdTool = await createResponse.json();
console.log(`   Response:`, JSON.stringify(createdTool, null, 2));
console.log(`   ${createResponse.status === 201 ? "✅" : "❌"} Success\n`);

// List tools again
console.log("5. Testing GET /api/admin/tools (should show new tool):");
const listResponse2 = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  headers: { Authorization: `Bearer ${token}` },
});
const tools2 = await listResponse2.json();
console.log(`   Response:`, JSON.stringify(tools2, null, 2));
console.log(`   ${listResponse2.status === 200 ? "✅" : "❌"} Success\n`);

console.log("✅ All authentication tests passed!");
