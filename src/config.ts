// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

export interface KeycloakConfig {
  realm: string;
  "auth-server-url": string;
  "ssl-required": string;
  resource: string;
  "bearer-only": boolean;
  "confidential-port": number;
}

export interface AppConfig {
  port: number;
  keycloak: KeycloakConfig;
  database: {
    url: string;
  };
}

const DEFAULT_KEYCLOAK_URL = "http://localhost:8080";
const DEFAULT_KEYCLOAK_REALM = "kyra";
const DEFAULT_KEYCLOAK_CLIENT = "kyra";

function ensureTrailingSlash(url: string): string {
  if (!url) {
    return "/";
  }
  return url.endsWith("/") ? url : `${url}/`;
}

export function loadConfig(): AppConfig {
  const port = process.env.PORT ? parseInt(process.env.PORT) : 3000;
  const databaseUrl = process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/kyra";

  const keycloakUrl = process.env.KEYCLOAK_URL || DEFAULT_KEYCLOAK_URL;
  const keycloakRealm = process.env.KEYCLOAK_REALM || DEFAULT_KEYCLOAK_REALM;
  const keycloakClient = process.env.KEYCLOAK_CLIENT || DEFAULT_KEYCLOAK_CLIENT;

  const keycloak: KeycloakConfig = {
    realm: keycloakRealm,
    "auth-server-url": ensureTrailingSlash(keycloakUrl),
    "ssl-required": "external",
    resource: keycloakClient,
    "bearer-only": true,
    "confidential-port": 0
  };

  return {
    port,
    keycloak,
    database: {
      url: databaseUrl
    }
  };
}
