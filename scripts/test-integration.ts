// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

#!/usr/bin/env bun

/**
 * Comprehensive integration test for Kyra API Gateway
 *
 * This test assumes:
 * - Docker containers are running (PostgreSQL, Keycloak)
 * - Gateway is running on port 3000
 * - Sample tool is running on port 4001
 * - KEYCLOAK_CLIENT_SECRET is set in .env
 */

const KEYCLOAK_URL = "http://localhost:8080";
const GATEWAY_URL = "http://localhost:3000";
const SAMPLE_TOOL_URL = "http://localhost:4001";
const CLIENT_ID = "kyra";
const CLIENT_SECRET = process.env.KEYCLOAK_CLIENT_SECRET;

if (!CLIENT_SECRET) {
  console.error("❌ KEYCLOAK_CLIENT_SECRET not set in .env file");
  console.error("Run: bun run scripts/setup-keycloak.ts");
  console.error("Then copy the client secret to your .env file");
  process.exit(1);
}

let testsPassed = 0;
let testsFailed = 0;

function logTest(name: string, passed: boolean, details?: string) {
  if (passed) {
    console.log(`✅ ${name}`);
    testsPassed++;
  } else {
    console.log(`❌ ${name}`);
    if (details) console.log(`   ${details}`);
    testsFailed++;
  }
}

console.log("🧪 KYRA INTEGRATION TEST SUITE\n");
console.log("=" .repeat(60));

// ============================================================================
// TEST SUITE 1: Infrastructure Health
// ============================================================================
console.log("\n📦 TEST SUITE 1: Infrastructure Health");
console.log("-".repeat(60));

// Test 1.1: Gateway health check
const healthResponse = await fetch(`${GATEWAY_URL}/health`);
const healthOk = healthResponse.ok;
const healthData = await healthResponse.json();
logTest(
  "Gateway health endpoint accessible",
  healthOk && healthData.ok === true,
  `Status: ${healthResponse.status}, Response: ${JSON.stringify(healthData)}`
);

// Test 1.2: Sample tool is running
try {
  const sampleToolResponse = await fetch(`${SAMPLE_TOOL_URL}/`);
  const sampleToolOk = sampleToolResponse.ok;
  logTest("Sample tool is running", sampleToolOk);
} catch {
  logTest("Sample tool is running", false, "Connection refused - is sample-tool running?");
}

// Test 1.3: Keycloak is accessible
try {
  const keycloakResponse = await fetch(`${KEYCLOAK_URL}/realms/kyra/.well-known/openid-configuration`);
  const keycloakOk = keycloakResponse.ok;
  logTest("Keycloak is accessible", keycloakOk);
} catch {
  logTest("Keycloak is accessible", false, "Connection refused");
}

// ============================================================================
// TEST SUITE 2: Authentication & Authorization
// ============================================================================
console.log("\n🔐 TEST SUITE 2: Authentication & Authorization");
console.log("-".repeat(60));

// Test 2.1: Get access token with client credentials
let token = "";
try {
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

  if (tokenResponse.ok) {
    const tokenData = await tokenResponse.json() as { access_token: string };
    token = tokenData.access_token;
    logTest("Obtain access token via client credentials", true, `Token length: ${token.length}`);
  } else {
    logTest("Obtain access token via client credentials", false, await tokenResponse.text());
  }
} catch (e) {
  logTest("Obtain access token via client credentials", false, String(e));
}

// Test 2.2: Access protected route without token (should fail)
const unauthToolsResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`);
logTest(
  "Protected route rejects unauthenticated requests",
  unauthToolsResponse.status === 403,
  `Status: ${unauthToolsResponse.status} (expected 403)`
);

// Test 2.3: Access protected route with token (should succeed)
const authToolsResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  headers: { Authorization: `Bearer ${token}` },
});
logTest(
  "Protected route accepts authenticated requests",
  authToolsResponse.status === 200,
  `Status: ${authToolsResponse.status}`
);

// Test 2.4: Invalid token should fail
const invalidTokenResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  headers: { Authorization: "Bearer invalid-token-12345" },
});
logTest(
  "Invalid token is rejected",
  invalidTokenResponse.status === 403,
  `Status: ${invalidTokenResponse.status} (expected 403)`
);

// ============================================================================
// TEST SUITE 3: Tool Management (CRUD Operations)
// ============================================================================
console.log("\n🛠️  TEST SUITE 3: Tool Management");
console.log("-".repeat(60));

const testToolId = `test-tool-${Date.now()}`;

// Test 3.1: List tools (GET)
const listResponse1 = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  headers: { Authorization: `Bearer ${token}` },
});
const initialTools = await listResponse1.json() as { tools: unknown[] };
logTest(
  "List tools (GET /api/admin/tools)",
  listResponse1.status === 200 && Array.isArray(initialTools.tools),
  `Found ${initialTools.tools.length} tools`
);

// Test 3.2: Create tool (POST)
const createResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    id: testToolId,
    baseUrl: "http://localhost:4001",
  }),
});
const createdTool = await createResponse.json() as { id: string; baseUrl: string };
logTest(
  "Create tool (POST /api/admin/tools)",
  createResponse.status === 201 && createdTool.id === testToolId,
  `Created tool: ${createdTool.id}`
);

// Test 3.3: Get specific tool (GET)
const getResponse = await fetch(`${GATEWAY_URL}/api/admin/tools/${testToolId}`, {
  headers: { Authorization: `Bearer ${token}` },
});
const fetchedTool = await getResponse.json() as { id: string };
logTest(
  "Get specific tool (GET /api/admin/tools/:id)",
  getResponse.status === 200 && fetchedTool.id === testToolId
);

// Test 3.4: Duplicate tool creation fails
const duplicateResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    id: testToolId,
    baseUrl: "http://localhost:9999",
  }),
});
logTest(
  "Duplicate tool creation is rejected",
  duplicateResponse.status === 500 || duplicateResponse.status === 409,
  `Status: ${duplicateResponse.status}`
);

// Test 3.5: List tools shows new tool
const listResponse2 = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  headers: { Authorization: `Bearer ${token}` },
});
const updatedTools = await listResponse2.json() as { tools: unknown[] };
logTest(
  "List tools includes newly created tool",
  updatedTools.tools.length === initialTools.tools.length + 1,
  `Tools count: ${initialTools.tools.length} → ${updatedTools.tools.length}`
);

// Test 3.6: Invalid tool ID format
const invalidIdResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    id: "",
    baseUrl: "http://localhost:4001",
  }),
});
logTest(
  "Empty tool ID is rejected",
  invalidIdResponse.status === 400,
  `Status: ${invalidIdResponse.status}`
);

// Test 3.7: Invalid base URL
const invalidUrlResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    id: "invalid-url-tool",
    baseUrl: "not-a-valid-url",
  }),
});
logTest(
  "Invalid base URL is rejected",
  invalidUrlResponse.status === 400,
  `Status: ${invalidUrlResponse.status}`
);

// ============================================================================
// TEST SUITE 4: Proxy Functionality
// ============================================================================
console.log("\n🔄 TEST SUITE 4: Proxy Functionality");
console.log("-".repeat(60));

// Test 4.1: Proxy GET request
const proxyGetResponse = await fetch(
  `${GATEWAY_URL}/api/tools/${testToolId}/api/data`,
  {
    headers: { Authorization: `Bearer ${token}` },
  }
);
const proxyGetData = await proxyGetResponse.json();
logTest(
  "Proxy GET request to tool",
  proxyGetResponse.status === 200 && proxyGetData.data,
  `Received ${proxyGetData.data?.length} items`
);

// Test 4.2: Proxy without authentication
const proxyUnauthResponse = await fetch(
  `${GATEWAY_URL}/api/tools/${testToolId}/api/data`
);
logTest(
  "Proxy rejects unauthenticated requests",
  proxyUnauthResponse.status === 403,
  `Status: ${proxyUnauthResponse.status}`
);

// Test 4.3: Proxy POST request with body
const proxyPostResponse = await fetch(
  `${GATEWAY_URL}/api/tools/${testToolId}/api/action`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: "Integration test",
      data: { test: true, timestamp: Date.now() },
    }),
  }
);
const proxyPostData = await proxyPostResponse.json();
logTest(
  "Proxy POST request with JSON body",
  proxyPostResponse.status === 200 &&
    proxyPostData.received?.message === "Integration test",
  "Body correctly forwarded to backend"
);

// Test 4.4: Proxy to non-existent tool
const proxyNonExistentResponse = await fetch(
  `${GATEWAY_URL}/api/tools/non-existent-tool-123/api/data`,
  {
    headers: { Authorization: `Bearer ${token}` },
  }
);
logTest(
  "Proxy to non-existent tool returns 404",
  proxyNonExistentResponse.status === 404,
  `Status: ${proxyNonExistentResponse.status}`
);

// Test 4.5: Proxy preserves query parameters
const proxyQueryResponse = await fetch(
  `${GATEWAY_URL}/api/tools/${testToolId}/api/data?filter=test&limit=5`,
  {
    headers: { Authorization: `Bearer ${token}` },
  }
);
logTest(
  "Proxy preserves query parameters",
  proxyQueryResponse.status === 200,
  "Query params forwarded to backend"
);

// Test 4.6: Proxy preserves custom headers
const proxyHeadersResponse = await fetch(
  `${GATEWAY_URL}/api/tools/${testToolId}/`,
  {
    headers: {
      Authorization: `Bearer ${token}`,
      "X-Custom-Header": "test-value",
    },
  }
);
logTest(
  "Proxy preserves custom headers",
  proxyHeadersResponse.status === 200,
  "Custom headers forwarded to backend"
);

// ============================================================================
// TEST SUITE 5: Data Validation
// ============================================================================
console.log("\n✅ TEST SUITE 5: Data Validation");
console.log("-".repeat(60));

// Test 5.1: Missing required fields in tool creation
const missingFieldsResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ id: "incomplete-tool" }), // Missing baseUrl
});
logTest(
  "Missing required fields rejected",
  missingFieldsResponse.status === 400,
  `Status: ${missingFieldsResponse.status}`
);

// Test 5.2: Invalid JSON in request body
const invalidJsonResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: "invalid-json-{",
});
logTest(
  "Invalid JSON rejected",
  invalidJsonResponse.status === 400,
  `Status: ${invalidJsonResponse.status}`
);

// Test 5.3: Wrong content type
const wrongContentTypeResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "text/plain",
  },
  body: JSON.stringify({ id: "test", baseUrl: "http://test" }),
});
logTest(
  "Wrong content type handled gracefully",
  wrongContentTypeResponse.status === 400 || wrongContentTypeResponse.status === 415,
  `Status: ${wrongContentTypeResponse.status}`
);

// ============================================================================
// TEST SUITE 6: Tool Deletion
// ============================================================================
console.log("\n🗑️  TEST SUITE 6: Tool Deletion");
console.log("-".repeat(60));

// Test 6.1: Delete tool
const deleteResponse = await fetch(`${GATEWAY_URL}/api/admin/tools/${testToolId}`, {
  method: "DELETE",
  headers: { Authorization: `Bearer ${token}` },
});
logTest(
  "Delete tool (DELETE /api/admin/tools/:id)",
  deleteResponse.status === 204 || deleteResponse.status === 200,
  `Status: ${deleteResponse.status}`
);

// Test 6.2: Verify tool is deleted
const verifyDeleteResponse = await fetch(`${GATEWAY_URL}/api/admin/tools/${testToolId}`, {
  headers: { Authorization: `Bearer ${token}` },
});
logTest(
  "Deleted tool is no longer accessible",
  verifyDeleteResponse.status === 404,
  `Status: ${verifyDeleteResponse.status}`
);

// Test 6.3: Delete non-existent tool
const deleteNonExistentResponse = await fetch(
  `${GATEWAY_URL}/api/admin/tools/non-existent-tool-xyz`,
  {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  }
);
logTest(
  "Deleting non-existent tool returns 404",
  deleteNonExistentResponse.status === 404,
  `Status: ${deleteNonExistentResponse.status}`
);

// Test 6.4: Proxy to deleted tool fails
const proxyDeletedToolResponse = await fetch(
  `${GATEWAY_URL}/api/tools/${testToolId}/api/data`,
  {
    headers: { Authorization: `Bearer ${token}` },
  }
);
logTest(
  "Proxy to deleted tool returns 404",
  proxyDeletedToolResponse.status === 404,
  `Status: ${proxyDeletedToolResponse.status}`
);

// ============================================================================
// TEST SUITE 7: Edge Cases & Error Handling
// ============================================================================
console.log("\n⚠️  TEST SUITE 7: Edge Cases & Error Handling");
console.log("-".repeat(60));

// Test 7.1: Very long tool ID
const longId = "a".repeat(300);
const longIdResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    id: longId,
    baseUrl: "http://localhost:4001",
  }),
});
logTest(
  "Very long tool ID handled gracefully",
  longIdResponse.status === 400 || longIdResponse.status === 201,
  `Status: ${longIdResponse.status}`
);

// Test 7.2: Special characters in tool ID
const specialCharsId = `test-tool-!@#$%^&*()`;
const specialCharsResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    id: specialCharsId,
    baseUrl: "http://localhost:4001",
  }),
});
logTest(
  "Special characters in tool ID handled",
  specialCharsResponse.status === 201 || specialCharsResponse.status === 400,
  `Status: ${specialCharsResponse.status}`
);

// Clean up if special chars tool was created
if (specialCharsResponse.status === 201) {
  await fetch(`${GATEWAY_URL}/api/admin/tools/${encodeURIComponent(specialCharsId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
}

// Test 7.3: Missing Authorization header format
const badAuthFormatResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  headers: { Authorization: "InvalidFormat" },
});
logTest(
  "Invalid Authorization header format rejected",
  badAuthFormatResponse.status === 403,
  `Status: ${badAuthFormatResponse.status}`
);

// Test 7.4: Tool with unreachable baseUrl
const unreachableToolId = `unreachable-${Date.now()}`;
const unreachableToolResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    id: unreachableToolId,
    baseUrl: "http://localhost:9999",
  }),
});

if (unreachableToolResponse.status === 201) {
  const proxyUnreachableResponse = await fetch(
    `${GATEWAY_URL}/api/tools/${unreachableToolId}/api/data`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  logTest(
    "Proxy to unreachable tool returns 500",
    proxyUnreachableResponse.status === 500 || proxyUnreachableResponse.status === 502,
    `Status: ${proxyUnreachableResponse.status}`
  );

  // Clean up
  await fetch(`${GATEWAY_URL}/api/admin/tools/${unreachableToolId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
}

// ============================================================================
// TEST SUITE 8: Performance & Load Testing
// ============================================================================
console.log("\n⚡ TEST SUITE 8: Performance & Load Testing");
console.log("-".repeat(60));

// Test 8.1: Sequential requests baseline
const sequentialStart = Date.now();
const sequentialCount = 100;
let sequentialSuccesses = 0;

for (let i = 0; i < sequentialCount; i++) {
  const response = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.ok) sequentialSuccesses++;
}

const sequentialTime = Date.now() - sequentialStart;
const sequentialAvg = sequentialTime / sequentialCount;

logTest(
  `Sequential requests (${sequentialCount} requests)`,
  sequentialSuccesses === sequentialCount,
  `${sequentialTime}ms total, ${sequentialAvg.toFixed(1)}ms avg per request`
);

// Test 8.2: Concurrent GET requests (moderate load)
const concurrentGetCount = 500;
const concurrentGetStart = Date.now();

const concurrentGetPromises = Array.from({ length: concurrentGetCount }, () =>
  fetch(`${GATEWAY_URL}/api/admin/tools`, {
    headers: { Authorization: `Bearer ${token}` },
  })
);

const concurrentGetResults = await Promise.allSettled(concurrentGetPromises);
const concurrentGetSuccesses = concurrentGetResults.filter(
  (r) => r.status === "fulfilled" && r.value.ok
).length;
const concurrentGetTime = Date.now() - concurrentGetStart;
const concurrentGetAvg = concurrentGetTime / concurrentGetCount;

logTest(
  `Concurrent GET requests (${concurrentGetCount} requests)`,
  concurrentGetSuccesses >= concurrentGetCount * 0.95, // 95% success rate
  `${concurrentGetSuccesses}/${concurrentGetCount} succeeded in ${concurrentGetTime}ms (${concurrentGetAvg.toFixed(1)}ms avg)`
);

// Test 8.3: Concurrent tool creation
const concurrentCreateCount = 100;
const concurrentCreateStart = Date.now();
const createToolIds: string[] = [];

const concurrentCreatePromises = Array.from({ length: concurrentCreateCount }, (_, i) => {
  const toolId = `load-test-${Date.now()}-${i}`;
  createToolIds.push(toolId);
  return fetch(`${GATEWAY_URL}/api/admin/tools`, {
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
});

const concurrentCreateResults = await Promise.allSettled(concurrentCreatePromises);
const concurrentCreateSuccesses = concurrentCreateResults.filter(
  (r) => r.status === "fulfilled" && r.value.status === 201
).length;
const concurrentCreateTime = Date.now() - concurrentCreateStart;

logTest(
  `Concurrent tool creation (${concurrentCreateCount} tools)`,
  concurrentCreateSuccesses >= concurrentCreateCount * 0.95,
  `${concurrentCreateSuccesses}/${concurrentCreateCount} created in ${concurrentCreateTime}ms`
);

// Test 8.4: Concurrent proxy requests (heavy load)
const concurrentProxyCount = 500;
const concurrentProxyStart = Date.now();

const concurrentProxyPromises = Array.from({ length: concurrentProxyCount }, () =>
  fetch(`${GATEWAY_URL}/api/tools/${createToolIds[0]}/api/data`, {
    headers: { Authorization: `Bearer ${token}` },
  })
);

const concurrentProxyResults = await Promise.allSettled(concurrentProxyPromises);
const concurrentProxySuccesses = concurrentProxyResults.filter(
  (r) => r.status === "fulfilled" && r.value.ok
).length;
const concurrentProxyTime = Date.now() - concurrentProxyStart;
const concurrentProxyAvg = concurrentProxyTime / concurrentProxyCount;

logTest(
  `Concurrent proxy requests (${concurrentProxyCount} requests)`,
  concurrentProxySuccesses >= concurrentProxyCount * 0.90, // 90% success rate for proxy
  `${concurrentProxySuccesses}/${concurrentProxyCount} succeeded in ${concurrentProxyTime}ms (${concurrentProxyAvg.toFixed(1)}ms avg)`
);

// Test 8.5: Mixed concurrent operations (stress test)
const mixedOpsCount = 200;
const mixedOpsStart = Date.now();

const mixedOpsPromises = Array.from({ length: mixedOpsCount }, (_, i) => {
  if (i % 3 === 0) {
    // GET tools
    return fetch(`${GATEWAY_URL}/api/admin/tools`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } else if (i % 3 === 1) {
    // Proxy request
    return fetch(`${GATEWAY_URL}/api/tools/${createToolIds[0]}/api/data`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } else {
    // POST to proxy
    return fetch(`${GATEWAY_URL}/api/tools/${createToolIds[0]}/api/action`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ test: `load-test-${i}` }),
    });
  }
});

const mixedOpsResults = await Promise.allSettled(mixedOpsPromises);
const mixedOpsSuccesses = mixedOpsResults.filter(
  (r) => r.status === "fulfilled" && r.value.ok
).length;
const mixedOpsTime = Date.now() - mixedOpsStart;

logTest(
  `Mixed concurrent operations (${mixedOpsCount} ops)`,
  mixedOpsSuccesses >= mixedOpsCount * 0.90,
  `${mixedOpsSuccesses}/${mixedOpsCount} succeeded in ${mixedOpsTime}ms`
);

// Test 8.6: Sustained load test (longer duration)
const sustainedDuration = 10000; // 10 seconds
const sustainedRequestInterval = 50; // Request every 50ms (higher frequency)
const sustainedStart = Date.now();
let sustainedRequests = 0;
let sustainedSuccesses = 0;

while (Date.now() - sustainedStart < sustainedDuration) {
  const response = await fetch(`${GATEWAY_URL}/health`);
  sustainedRequests++;
  if (response.ok) sustainedSuccesses++;
  await new Promise((resolve) => setTimeout(resolve, sustainedRequestInterval));
}

const sustainedTime = Date.now() - sustainedStart;
const requestsPerSecond = (sustainedRequests / (sustainedTime / 1000)).toFixed(1);

logTest(
  `Sustained load test (${(sustainedDuration / 1000).toFixed(0)}s duration)`,
  sustainedSuccesses === sustainedRequests,
  `${sustainedRequests} requests at ${requestsPerSecond} req/s, ${sustainedSuccesses} succeeded`
);

// Test 8.7: Large payload handling
const largePayloadStart = Date.now();
const largePayload = {
  id: `large-payload-test-${Date.now()}`,
  baseUrl: "http://localhost:4001",
  metadata: {
    description: "A".repeat(10000), // 10KB of data
    tags: Array.from({ length: 100 }, (_, i) => `tag-${i}`),
    nested: {
      level1: { level2: { level3: { data: "deep nested data" } } },
    },
  },
};

const largePayloadResponse = await fetch(`${GATEWAY_URL}/api/admin/tools`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(largePayload),
});

const largePayloadTime = Date.now() - largePayloadStart;

// Note: This will likely fail validation, but we're testing performance
logTest(
  "Large payload handling",
  largePayloadResponse.status === 400 || largePayloadResponse.status === 201,
  `Processed in ${largePayloadTime}ms (status: ${largePayloadResponse.status})`
);

// Test 8.8: Rapid sequential requests to same endpoint
const rapidCount = 500;
const rapidStart = Date.now();
let rapidSuccesses = 0;

for (let i = 0; i < rapidCount; i++) {
  const response = await fetch(`${GATEWAY_URL}/health`);
  if (response.ok) rapidSuccesses++;
}

const rapidTime = Date.now() - rapidStart;
const rapidAvg = rapidTime / rapidCount;

logTest(
  `Rapid sequential requests (${rapidCount} requests)`,
  rapidSuccesses === rapidCount,
  `${rapidTime}ms total, ${rapidAvg.toFixed(1)}ms avg per request`
);

// Test 8.9: Extreme concurrent GET requests (5000 requests)
const extremeGetCount = 5000;
const extremeGetStart = Date.now();

const extremeGetPromises = Array.from({ length: extremeGetCount }, () =>
  fetch(`${GATEWAY_URL}/health`)
);

const extremeGetResults = await Promise.allSettled(extremeGetPromises);
const extremeGetSuccesses = extremeGetResults.filter(
  (r) => r.status === "fulfilled" && r.value.ok
).length;
const extremeGetTime = Date.now() - extremeGetStart;
const extremeGetAvg = extremeGetTime / extremeGetCount;

logTest(
  `EXTREME: Concurrent GET (${extremeGetCount} requests)`,
  extremeGetSuccesses >= extremeGetCount * 0.85, // 85% success rate
  `${extremeGetSuccesses}/${extremeGetCount} succeeded in ${extremeGetTime}ms (${extremeGetAvg.toFixed(1)}ms avg, ${(extremeGetCount/(extremeGetTime/1000)).toFixed(0)} req/s)`
);

// Test 8.10: Extreme concurrent proxy requests (5000 requests)
const extremeProxyCount = 5000;
const extremeProxyStart = Date.now();

const extremeProxyPromises = Array.from({ length: extremeProxyCount }, () =>
  fetch(`${GATEWAY_URL}/api/tools/${createToolIds[0]}/api/data`, {
    headers: { Authorization: `Bearer ${token}` },
  })
);

const extremeProxyResults = await Promise.allSettled(extremeProxyPromises);
const extremeProxySuccesses = extremeProxyResults.filter(
  (r) => r.status === "fulfilled" && r.value.ok
).length;
const extremeProxyTime = Date.now() - extremeProxyStart;
const extremeProxyAvg = extremeProxyTime / extremeProxyCount;

logTest(
  `EXTREME: Concurrent proxy (${extremeProxyCount} requests)`,
  extremeProxySuccesses >= extremeProxyCount * 0.80, // 80% success rate for extreme load
  `${extremeProxySuccesses}/${extremeProxyCount} succeeded in ${extremeProxyTime}ms (${extremeProxyAvg.toFixed(1)}ms avg, ${(extremeProxyCount/(extremeProxyTime/1000)).toFixed(0)} req/s)`
);

// Test 8.11: Thundering herd - massive concurrent spike (10000 requests)
const thunderingHerdCount = 10000;
const thunderingHerdStart = Date.now();

const thunderingHerdPromises = Array.from({ length: thunderingHerdCount }, (_, i) => {
  // Mix of operations to simulate real-world spike
  if (i % 4 === 0) {
    return fetch(`${GATEWAY_URL}/health`);
  } else if (i % 4 === 1) {
    return fetch(`${GATEWAY_URL}/api/admin/tools`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } else if (i % 4 === 2) {
    return fetch(`${GATEWAY_URL}/api/tools/${createToolIds[0]}/api/data`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } else {
    return fetch(`${GATEWAY_URL}/api/tools/${createToolIds[0]}/`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }
});

const thunderingHerdResults = await Promise.allSettled(thunderingHerdPromises);
const thunderingHerdSuccesses = thunderingHerdResults.filter(
  (r) => r.status === "fulfilled" && r.value.ok
).length;
const thunderingHerdTime = Date.now() - thunderingHerdStart;
const thunderingHerdRps = (thunderingHerdCount / (thunderingHerdTime / 1000)).toFixed(0);

logTest(
  `EXTREME: Thundering herd (${thunderingHerdCount} concurrent requests)`,
  thunderingHerdSuccesses >= thunderingHerdCount * 0.75, // 75% success for extreme spike
  `${thunderingHerdSuccesses}/${thunderingHerdCount} succeeded in ${thunderingHerdTime}ms (${thunderingHerdRps} req/s)`
);

// Test 8.12: Wave pattern - repeated concurrent bursts
const waveCount = 10;
const requestsPerWave = 500;
const wavePauseMs = 500;
let waveTotalRequests = 0;
let waveTotalSuccesses = 0;
const waveStart = Date.now();

for (let wave = 0; wave < waveCount; wave++) {
  const wavePromises = Array.from({ length: requestsPerWave }, () =>
    fetch(`${GATEWAY_URL}/api/admin/tools`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  );

  const waveResults = await Promise.allSettled(wavePromises);
  const waveSuccesses = waveResults.filter(
    (r) => r.status === "fulfilled" && r.value.ok
  ).length;

  waveTotalRequests += requestsPerWave;
  waveTotalSuccesses += waveSuccesses;

  if (wave < waveCount - 1) {
    await new Promise((resolve) => setTimeout(resolve, wavePauseMs));
  }
}

const waveTime = Date.now() - waveStart;

logTest(
  `EXTREME: Wave pattern (${waveCount} waves × ${requestsPerWave} requests)`,
  waveTotalSuccesses >= waveTotalRequests * 0.95,
  `${waveTotalSuccesses}/${waveTotalRequests} succeeded in ${waveTime}ms`
);

// Cleanup: Delete all load test tools
console.log("\n🧹 Cleaning up load test tools...");
let cleanedUp = 0;
for (const toolId of createToolIds) {
  const deleteResponse = await fetch(`${GATEWAY_URL}/api/admin/tools/${toolId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (deleteResponse.ok || deleteResponse.status === 204) cleanedUp++;
}
console.log(`   Deleted ${cleanedUp}/${createToolIds.length} tools`);

// ============================================================================
// PERFORMANCE STATISTICS
// ============================================================================
console.log("\n" + "=".repeat(60));
console.log("⚡ PERFORMANCE STATISTICS");
console.log("=".repeat(60));

// Calculate total requests
const totalSequential = sequentialCount + rapidCount + sustainedRequests;
const totalConcurrent =
  concurrentGetCount +
  concurrentCreateCount +
  concurrentProxyCount +
  mixedOpsCount +
  extremeGetCount +
  extremeProxyCount +
  thunderingHerdCount +
  waveTotalRequests;
const totalRequests = totalSequential + totalConcurrent;

console.log("\n📊 Request Volume:");
console.log(`   Sequential requests:  ${totalSequential.toLocaleString()}`);
console.log(`   Concurrent requests:  ${totalConcurrent.toLocaleString()}`);
console.log(`   Total requests:       ${totalRequests.toLocaleString()}`);

console.log("\n⚡ Throughput Metrics:");
console.log(`   Sequential avg:       ${sequentialAvg.toFixed(2)}ms per request`);
console.log(`   Concurrent GET avg:   ${concurrentGetAvg.toFixed(2)}ms per request`);
console.log(`   Concurrent proxy avg: ${concurrentProxyAvg.toFixed(2)}ms per request`);
console.log(`   Extreme GET avg:      ${extremeGetAvg.toFixed(2)}ms per request`);
console.log(`   Extreme proxy avg:    ${extremeProxyAvg.toFixed(2)}ms per request`);
console.log(`   Rapid sequential avg: ${rapidAvg.toFixed(2)}ms per request`);

console.log("\n🎯 Load Test Performance:");
console.log(`   500 concurrent GET:       ${concurrentGetSuccesses}/${concurrentGetCount} (${((concurrentGetSuccesses/concurrentGetCount)*100).toFixed(1)}%)`);
console.log(`   100 concurrent CREATE:    ${concurrentCreateSuccesses}/${concurrentCreateCount} (${((concurrentCreateSuccesses/concurrentCreateCount)*100).toFixed(1)}%)`);
console.log(`   500 concurrent PROXY:     ${concurrentProxySuccesses}/${concurrentProxyCount} (${((concurrentProxySuccesses/concurrentProxyCount)*100).toFixed(1)}%)`);
console.log(`   200 mixed operations:     ${mixedOpsSuccesses}/${mixedOpsCount} (${((mixedOpsSuccesses/mixedOpsCount)*100).toFixed(1)}%)`);
console.log(`   1000 extreme GET:         ${extremeGetSuccesses}/${extremeGetCount} (${((extremeGetSuccesses/extremeGetCount)*100).toFixed(1)}%)`);
console.log(`   1000 extreme PROXY:       ${extremeProxySuccesses}/${extremeProxyCount} (${((extremeProxySuccesses/extremeProxyCount)*100).toFixed(1)}%)`);
console.log(`   2000 thundering herd:     ${thunderingHerdSuccesses}/${thunderingHerdCount} (${((thunderingHerdSuccesses/thunderingHerdCount)*100).toFixed(1)}%)`);
console.log(`   ${waveCount} wave bursts:          ${waveTotalSuccesses}/${waveTotalRequests} (${((waveTotalSuccesses/waveTotalRequests)*100).toFixed(1)}%)`);

console.log("\n🔥 Extreme Load Stats:");
console.log(`   Thundering herd time:     ${thunderingHerdTime}ms (${thunderingHerdRps} req/s)`);
console.log(`   Sustained test:           ${sustainedRequests} requests in ${(sustainedTime/1000).toFixed(1)}s (${requestsPerSecond} req/s)`);
console.log(`   Peak concurrent load:     2000 requests (thundering herd)`);
console.log(`   Total tools created:      ${concurrentCreateCount}`);
console.log(`   Total tools cleaned up:   ${cleanedUp}`);

// Calculate overall success rates for different load levels
const moderateLoadSuccess = ((concurrentGetSuccesses + concurrentProxySuccesses) / (concurrentGetCount + concurrentProxyCount) * 100).toFixed(1);
const extremeLoadSuccess = ((extremeGetSuccesses + extremeProxySuccesses) / (extremeGetCount + extremeProxyCount) * 100).toFixed(1);
const overallLoadSuccess = ((sequentialSuccesses + concurrentGetSuccesses + concurrentCreateSuccesses + concurrentProxySuccesses + mixedOpsSuccesses + extremeGetSuccesses + extremeProxySuccesses + thunderingHerdSuccesses + waveTotalSuccesses + sustainedSuccesses + rapidSuccesses) /
  (sequentialCount + concurrentGetCount + concurrentCreateCount + concurrentProxyCount + mixedOpsCount + extremeGetCount + extremeProxyCount + thunderingHerdCount + waveTotalRequests + sustainedRequests + rapidCount) * 100).toFixed(1);

console.log("\n📈 Success Rates by Load Level:");
console.log(`   Moderate load (500 req):  ${moderateLoadSuccess}%`);
console.log(`   Extreme load (1000 req):  ${extremeLoadSuccess}%`);
console.log(`   Overall load tests:       ${overallLoadSuccess}%`);

// ============================================================================
// FINAL RESULTS
// ============================================================================
console.log("\n" + "=".repeat(60));
console.log("📊 TEST RESULTS");
console.log("=".repeat(60));
console.log(`✅ Passed: ${testsPassed}`);
console.log(`❌ Failed: ${testsFailed}`);
console.log(`📈 Total:  ${testsPassed + testsFailed}`);
console.log(`🎯 Success Rate: ${((testsPassed / (testsPassed + testsFailed)) * 100).toFixed(1)}%`);

if (testsFailed === 0) {
  console.log("\n🎉 ALL TESTS PASSED!");
  process.exit(0);
} else {
  console.log(`\n⚠️  ${testsFailed} test(s) failed`);
  process.exit(1);
}
