#!/usr/bin/env bun

const CLIENT_SECRET = process.env.KEYCLOAK_CLIENT_SECRET;

if (!CLIENT_SECRET) {
  console.error("❌ KEYCLOAK_CLIENT_SECRET not set in .env file");
  console.error("Run: bun run scripts/setup-keycloak.ts");
  console.error("Then copy the client secret to your .env file");
  process.exit(1);
}

console.log("🧪 Testing POST requests through proxy...\n");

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
console.log("✅ Token obtained\n");

// Test POST with body through proxy
console.log("Testing: POST /api/tools/sample-tool/api/action with JSON body");
const postResponse = await fetch(
  "http://localhost:3000/api/tools/sample-tool/api/action",
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message: "Hello from proxy!", data: { test: 123 } }),
  }
);

if (postResponse.ok) {
  const data = await postResponse.json();
  console.log("✅ POST through proxy successful!");
  console.log("   Response:", JSON.stringify(data, null, 2));

  // Verify the body was properly forwarded
  if (data.received && data.received.message === "Hello from proxy!") {
    console.log("\n✅ Request body was properly forwarded to backend!");
  } else {
    console.log("\n⚠️  Response doesn't match expected format");
  }
} else {
  console.log("❌ POST failed:", postResponse.status, postResponse.statusText);
  console.log(await postResponse.text());
}
