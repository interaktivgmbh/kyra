#!/bin/bash

set -e

echo "🚀 Starting test proxy flow..."
echo ""

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Wait for service to be ready
wait_for_service() {
    local url=$1
    local name=$2
    local max_attempts=30
    local attempt=1

    echo -n "⏳ Waiting for $name to be ready..."
    while ! curl -s "$url" > /dev/null 2>&1; do
        if [ $attempt -ge $max_attempts ]; then
            echo " ❌ Failed!"
            echo "Error: $name did not become ready in time"
            exit 1
        fi
        sleep 1
        attempt=$((attempt + 1))
    done
    echo " ✅"
}

# Start sample tool in background
echo "${BLUE}Starting sample tool...${NC}"
bun run tools/sample-tool.ts > /dev/null 2>&1 &
TOOL_PID=$!
echo "Sample tool PID: $TOOL_PID"

# Start kyra gateway in background
echo "${BLUE}Starting Kyra gateway...${NC}"
bun run index.ts > /dev/null 2>&1 &
GATEWAY_PID=$!
echo "Gateway PID: $GATEWAY_PID"

# Cleanup function
cleanup() {
    echo ""
    echo "🧹 Cleaning up..."
    kill $TOOL_PID 2>/dev/null || true
    kill $GATEWAY_PID 2>/dev/null || true
    exit
}

# Set trap to cleanup on script exit
trap cleanup EXIT INT TERM

# Wait for services
wait_for_service "http://localhost:4001" "Sample tool"
wait_for_service "http://localhost:3000/health" "Gateway"

echo ""
echo "${GREEN}✅ All services ready!${NC}"
echo ""

# Register the tool
echo "${BLUE}📝 Registering sample-tool...${NC}"
REGISTER_RESPONSE=$(curl -s -X POST http://localhost:3000/api/admin/tools \
  -H "Content-Type: application/json" \
  -d '{
    "id": "sample-tool",
    "baseUrl": "http://localhost:4001"
  }')
echo "Response: $REGISTER_RESPONSE"
echo ""

# List tools
echo "${BLUE}📋 Listing all tools...${NC}"
LIST_RESPONSE=$(curl -s http://localhost:3000/api/admin/tools)
echo "Response: $LIST_RESPONSE"
echo ""

# Test proxy - GET request to root
echo "${BLUE}🔄 Testing proxy - GET / via gateway...${NC}"
PROXY_RESPONSE=$(curl -s http://localhost:3000/api/tools/sample-tool/)
echo "Response: $PROXY_RESPONSE"
echo ""

# Test proxy - GET request to /api/data
echo "${BLUE}🔄 Testing proxy - GET /api/data via gateway...${NC}"
PROXY_DATA_RESPONSE=$(curl -s http://localhost:3000/api/tools/sample-tool/api/data)
echo "Response: $PROXY_DATA_RESPONSE"
echo ""

# Test proxy - POST request
echo "${BLUE}🔄 Testing proxy - POST /api/action via gateway...${NC}"
PROXY_POST_RESPONSE=$(curl -s -X POST http://localhost:3000/api/tools/sample-tool/api/action \
  -H "Content-Type: application/json" \
  -d '{"test": "data"}')
echo "Response: $PROXY_POST_RESPONSE"
echo ""

echo "${GREEN}✅ All tests completed successfully!${NC}"
echo ""
echo "Press Ctrl+C to stop services..."

# Keep script running
wait
