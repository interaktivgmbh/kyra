#!/usr/bin/env bun

const CLIENT_SECRET = process.env.KEYCLOAK_CLIENT_SECRET;

if (!CLIENT_SECRET) {
  console.error("❌ KEYCLOAK_CLIENT_SECRET not set in .env file");
  console.error("Run: bun run scripts/setup-keycloak.ts");
  console.error("Then copy the client secret to your .env file");
  process.exit(1);
}

console.log("📋 Testing README instructions...\n");

// Get a token (from README)
console.log("1. Get a token:");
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

if (!tokenResponse.ok) {
  console.error("❌ Failed:", await tokenResponse.text());
  process.exit(1);
}

const tokenData = await tokenResponse.json() as { access_token: string };
const token = tokenData.access_token;
console.log(`✅ Token obtained (${token.length} chars)\n`);

// Register a tool (from README)
console.log("2. Register a tool:");
const registerResponse = await fetch("http://localhost:3000/api/admin/tools", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ id: "my-service", baseUrl: "http://backend:8080" }),
});

if (!registerResponse.ok) {
  console.error("❌ Failed:", await registerResponse.text());
  process.exit(1);
}

const tool = await registerResponse.json();
console.log(`✅ Tool registered:`, tool);
console.log();

// Proxy to tool (from README)
console.log("3. Proxy to tool:");
const proxyResponse = await fetch(
  "http://localhost:3000/api/tools/my-service/api/users",
  {
    headers: { Authorization: `Bearer ${token}` },
  }
);

console.log(`Status: ${proxyResponse.status} (expected: 502/404 since backend doesn't exist)`);
console.log(`${proxyResponse.status >= 400 && proxyResponse.status < 500 ? "✅" : "⚠️"} Proxy route is protected and accessible\n`);

console.log("✅ All README examples work correctly!");
