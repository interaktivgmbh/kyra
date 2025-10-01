#!/usr/bin/env bun

const CLIENT_SECRET = process.env.KEYCLOAK_CLIENT_SECRET;

if (!CLIENT_SECRET) {
  console.error("❌ KEYCLOAK_CLIENT_SECRET not set in .env file");
  console.error("Run: bun run scripts/setup-keycloak.ts");
  console.error("Then copy the client secret to your .env file");
  process.exit(1);
}

console.log("🔄 Testing complete proxy flow...\n");

// Get token
const tokenResponse = await fetch(
  "http://localhost:8080/realms/kyra/protocol/openid-connect/token",
  {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: "kyra",
      client_secret: CLIENT_SECRET,
    }),
  }
);

const tokenData = await tokenResponse.json() as { access_token: string };
const token = tokenData.access_token;

// Register sample-tool
console.log("1. Registering sample-tool at http://localhost:4001");
const registerResponse = await fetch("http://localhost:3000/api/admin/tools", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ id: "sample-tool", baseUrl: "http://localhost:4001" }),
});

const tool = await registerResponse.json();
console.log(`✅ Tool registered:`, tool);
console.log();

// Test proxy
console.log("2. Testing proxy to sample-tool:");
const proxyResponse = await fetch(
  "http://localhost:3000/api/tools/sample-tool/api/data",
  {
    headers: { Authorization: `Bearer ${token}` },
  }
);

if (proxyResponse.ok) {
  const data = await proxyResponse.json();
  console.log(`✅ Proxy successful! Data:`, data);
} else {
  console.log(`❌ Proxy failed: ${proxyResponse.status} ${proxyResponse.statusText}`);
  console.log(await proxyResponse.text());
}
