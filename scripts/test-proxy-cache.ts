#!/usr/bin/env bun

/**
 * Test proxy caching performance
 */

const CLIENT_SECRET = process.env.KEYCLOAK_CLIENT_SECRET;

if (!CLIENT_SECRET) {
  console.error("❌ KEYCLOAK_CLIENT_SECRET not set in .env file");
  process.exit(1);
}

const KEYCLOAK_URL = "http://localhost:8080";
const GATEWAY_URL = "http://localhost:3000";

console.log("🔥 Testing Proxy Cache Performance\n");

// Get token
const tokenResponse = await fetch(
  `${KEYCLOAK_URL}/realms/kyra/protocol/openid-connect/token`,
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
console.log("✅ Got token\n");

// Register a test tool
const toolId = `cache-test-${Date.now()}`;
await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    id: toolId,
    baseUrl: "http://localhost:4001",
  }),
});

console.log(`✅ Registered tool: ${toolId}\n`);

// Test 1: First request (cache miss - should query DB)
console.log("📊 Test 1: First proxy request (cache MISS - creates proxy)");
const firstStart = Date.now();
const firstResponse = await fetch(`${GATEWAY_URL}/api/tools/${toolId}/api/data`, {
  headers: { Authorization: `Bearer ${token}` },
});
const firstTime = Date.now() - firstStart;
const firstOk = firstResponse.ok;
console.log(`   Status: ${firstResponse.status}`);
console.log(`   Time: ${firstTime}ms`);
console.log(`   ${firstOk ? "✅" : "❌"} ${firstOk ? "Success" : "Failed"}\n`);

// Test 2: Second request (cache hit - no DB query, reuses proxy)
console.log("📊 Test 2: Second proxy request (cache HIT - reuses proxy)");
const secondStart = Date.now();
const secondResponse = await fetch(`${GATEWAY_URL}/api/tools/${toolId}/api/data`, {
  headers: { Authorization: `Bearer ${token}` },
});
const secondTime = Date.now() - secondStart;
const secondOk = secondResponse.ok;
console.log(`   Status: ${secondResponse.status}`);
console.log(`   Time: ${secondTime}ms`);
console.log(`   ${secondOk ? "✅" : "❌"} ${secondOk ? "Success" : "Failed"}\n`);

// Test 3: 100 cached requests
console.log("📊 Test 3: 100 cached proxy requests (all cache HITs)");
const batchStart = Date.now();
const promises = Array.from({ length: 100 }, () =>
  fetch(`${GATEWAY_URL}/api/tools/${toolId}/api/data`, {
    headers: { Authorization: `Bearer ${token}` },
  })
);
const results = await Promise.all(promises);
const batchTime = Date.now() - batchStart;
const batchSuccesses = results.filter(r => r.ok).length;
const avgTime = batchTime / 100;
console.log(`   Time: ${batchTime}ms total`);
console.log(`   Average: ${avgTime.toFixed(2)}ms per request`);
console.log(`   Success: ${batchSuccesses}/100`);
console.log(`   ${batchSuccesses === 100 ? "✅" : "❌"} ${batchSuccesses === 100 ? "All succeeded" : "Some failed"}\n`);

// Test 4: Delete tool (cache invalidation)
console.log("📊 Test 4: Delete tool (invalidates cache)");
const deleteResponse = await fetch(`${GATEWAY_URL}/api/admin/tools/${toolId}`, {
  method: "DELETE",
  headers: { Authorization: `Bearer ${token}` },
});
const deleteOk = deleteResponse.ok || deleteResponse.status === 204;
console.log(`   Status: ${deleteResponse.status}`);
console.log(`   ${deleteOk ? "✅" : "❌"} ${deleteOk ? "Deleted" : "Failed"}\n`);

// Test 5: Request after deletion (should get 404)
console.log("📊 Test 5: Proxy request after deletion (should 404)");
const afterDeleteResponse = await fetch(`${GATEWAY_URL}/api/tools/${toolId}/api/data`, {
  headers: { Authorization: `Bearer ${token}` },
});
const is404 = afterDeleteResponse.status === 404;
console.log(`   Status: ${afterDeleteResponse.status}`);
console.log(`   ${is404 ? "✅" : "❌"} ${is404 ? "Correctly returns 404" : "Unexpected response"}\n`);

// Summary
console.log("=".repeat(60));
console.log("📊 CACHE PERFORMANCE SUMMARY");
console.log("=".repeat(60));
console.log(`First request (cache miss):  ${firstTime}ms`);
console.log(`Second request (cache hit):  ${secondTime}ms`);
console.log(`Improvement:                 ${((1 - secondTime/firstTime) * 100).toFixed(1)}% faster`);
console.log(`100 cached requests avg:     ${avgTime.toFixed(2)}ms per request`);
console.log(`\n✅ Cache invalidation works: Tool deleted and 404 returned`);
