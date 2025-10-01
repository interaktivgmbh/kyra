# Kyra - API Gateway

Simplified API gateway with centralized tool management, dynamic proxying, and Keycloak authentication.

## Quick Start

```bash
# Install dependencies
bun install

# Configure environment
cp .env.example .env

# Start infrastructure
bun run docker:up

# Setup Keycloak (save the client secret!)
bun run scripts/setup-keycloak.ts

# Run migrations
bun run db:migrate

# Start gateway
bun run dev

# Test everything works
bun run scripts/test-readme.ts
```

## Usage

Get a token:
```bash
curl -X POST http://localhost:8080/realms/kyra/protocol/openid-connect/token \
  -d "grant_type=client_credentials" \
  -d "client_id=kyra" \
  -d "client_secret=<SECRET>"
```

Register a tool:
```bash
curl -X POST http://localhost:3000/api/admin/tools \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"id": "my-service", "baseUrl": "http://backend:8080"}'
```

Proxy to tool:
```bash
curl http://localhost:3000/api/tools/my-service/api/users \
  -H "Authorization: Bearer <TOKEN>"
```

## Key Scripts

```bash
bun run docker:up                      # Start containers
bun run docker:clean                   # Reset everything (deletes volumes)
bun run dev                            # Start gateway
bun run check                          # Lint, typecheck, test, build
bun run scripts/test-readme.ts         # Test all README examples
```

## API Endpoints

- `GET/POST/DELETE /api/admin/tools` - Tool management (protected)
- `* /api/tools/:toolId/*` - Proxy to registered tools (protected)
- `GET /health` - Health check (public)

## Stack

Bun + TypeScript + Express 5 + Keycloak + PostgreSQL + Drizzle ORM
