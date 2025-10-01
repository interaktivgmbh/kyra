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

console.log("🔐 Testing Proxy authentication...\n");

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

// Test proxy without auth
console.log("2. Testing /api/tools/test-tool/api/data WITHOUT auth (should fail):");
const unauthResponse = await fetch(`${GATEWAY_URL}/api/tools/test-tool/api/data`);
console.log(`   Status: ${unauthResponse.status} ${unauthResponse.statusText}`);
console.log(`   ${unauthResponse.status === 403 ? "✅" : "❌"} Correctly rejected\n`);

// Test proxy with auth
console.log("3. Testing /api/tools/test-tool/api/data WITH auth:");
const proxyResponse = await fetch(`${GATEWAY_URL}/api/tools/test-tool/api/data`, {
  headers: { Authorization: `Bearer ${token}` },
});
console.log(`   Status: ${proxyResponse.status} ${proxyResponse.statusText}`);

if (proxyResponse.ok) {
  const data = await proxyResponse.json();
  console.log(`   Response:`, JSON.stringify(data, null, 2));
  console.log(`   ✅ Proxy working with authentication\n`);
} else {
  const text = await proxyResponse.text();
  console.log(`   Response:`, text);
  console.log(`   ❌ Failed\n`);
}

console.log("✅ All proxy authentication tests completed!");
