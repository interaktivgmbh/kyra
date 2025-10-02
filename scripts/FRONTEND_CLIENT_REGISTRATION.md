# Frontend Client Registration

This guide explains how to register your frontend application as a Keycloak client for OAuth2/OIDC authentication with the Kyra gateway.

## Overview

Frontend applications need to register themselves in Keycloak to:
- Obtain OAuth2/OIDC tokens for users
- Make authenticated requests to the Kyra gateway
- Enable CORS for cross-origin requests

## Quick Start

### 1. Copy the Registration Script

Copy `scripts/register-frontend-client.ts` to your frontend repository.

### 2. Run the Script

```bash
# Using environment variables
CLIENT_ID=my-app FRONTEND_URL=http://localhost:5174 bun run register-frontend-client.ts

# Or with custom Keycloak settings
KEYCLOAK_URL=http://localhost:8080 \
KEYCLOAK_REALM=kyra \
CLIENT_ID=my-app \
FRONTEND_URL=http://localhost:5174 \
bun run register-frontend-client.ts
```

### 3. Use the Credentials

The script will output configuration for your frontend:
- Client ID
- Token endpoint
- Redirect URIs
- Example authentication flows

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `CLIENT_ID` | **Yes** | - | Your unique client ID (e.g., `my-app`) |
| `FRONTEND_URL` | **Yes** | - | Your frontend URL (e.g., `http://localhost:5174`) |
| `KEYCLOAK_URL` | No | `http://localhost:8080` | Keycloak server URL |
| `KEYCLOAK_REALM` | No | `kyra` | Keycloak realm name |
| `KEYCLOAK_ADMIN` | No | `admin` | Keycloak admin username |
| `KEYCLOAK_ADMIN_PASSWORD` | No | `admin` | Keycloak admin password |

## What Gets Configured

The script creates/updates a Keycloak client with:

- **Client Type**: Public (no client secret required)
- **Redirect URI**: `${FRONTEND_URL}/*`
- **Web Origins**: `${FRONTEND_URL}` (enables CORS)
- **Standard Flow**: Enabled (Authorization Code flow)
- **Direct Access Grants**: Enabled (Resource Owner Password Credentials)

## Authentication Flows

### Option 1: Direct Access Grants (Password Flow)

Simple username/password authentication:

```javascript
const response = await fetch('http://localhost:8080/realms/kyra/protocol/openid-connect/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    grant_type: 'password',
    client_id: 'my-app',
    username: 'interaktiv',
    password: '1nterakt1v'
  })
});

const { access_token } = await response.json();
```

### Option 2: Standard Flow (Authorization Code)

Browser-based OAuth2 flow:

```javascript
// 1. Redirect user to Keycloak login
const authUrl = new URL('http://localhost:8080/realms/kyra/protocol/openid-connect/auth');
authUrl.searchParams.set('client_id', 'my-app');
authUrl.searchParams.set('redirect_uri', 'http://localhost:5174/callback');
authUrl.searchParams.set('response_type', 'code');
authUrl.searchParams.set('scope', 'openid profile email');
window.location.href = authUrl.toString();

// 2. Handle callback and exchange code for token
const code = new URLSearchParams(window.location.search).get('code');
const response = await fetch('http://localhost:8080/realms/kyra/protocol/openid-connect/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: 'my-app',
    code: code,
    redirect_uri: 'http://localhost:5174/callback'
  })
});

const { access_token } = await response.json();
```

## Using the Token with Kyra Gateway

Once you have an access token, include it in requests to the gateway:

```javascript
const response = await fetch('http://localhost:3000/api/admin/tools', {
  headers: {
    'Authorization': `Bearer ${access_token}`
  }
});
```

## User Credentials (Development)

For development/testing, a default user is available:

- **Username**: `interaktiv`
- **Password**: `1nterakt1v`

**⚠️ Production**: Create proper users in Keycloak for production use.

## Updating Client Configuration

The registration script is **idempotent** - you can run it multiple times:
- First run: Creates the client
- Subsequent runs: Updates the client configuration

This is useful when:
- Changing your frontend URL
- Updating redirect URIs
- Modifying CORS settings

## Example: Adding to package.json

```json
{
  "scripts": {
    "setup:keycloak": "CLIENT_ID=my-app FRONTEND_URL=http://localhost:5174 bun run register-frontend-client.ts"
  }
}
```

Then run: `bun run setup:keycloak`

## Troubleshooting

### "Keycloak not ready after 30 attempts"
- Ensure Keycloak is running: `docker ps | grep keycloak`
- Check Keycloak URL is correct

### "Failed to get admin token"
- Verify `KEYCLOAK_ADMIN` and `KEYCLOAK_ADMIN_PASSWORD` are correct
- Default is `admin` / `admin`

### CORS errors in browser
- Ensure frontend URL matches exactly (including protocol and port)
- Check `webOrigins` in Keycloak admin console matches your frontend URL

### Token works in curl but not in browser
- Check browser console for CORS errors
- Verify redirect URIs include your callback path

## Production Considerations

1. **Use environment variables**: Don't hardcode credentials
2. **Secure admin credentials**: Change default Keycloak admin password
3. **HTTPS in production**: Use `https://` URLs for frontend and Keycloak
4. **User management**: Create proper user accounts, don't use dev credentials
5. **Token security**: Store tokens securely (httpOnly cookies recommended)
