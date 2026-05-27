import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { apiKey } from "@better-auth/api-key";
import { genericOAuth } from "better-auth/plugins/generic-oauth";
import { db } from ".";
import * as schema from "@/lib/db/schema";

const passwordSignInEnabled = process.env.DISABLE_PASSWORD_SIGNIN !== "true";

const oidcProvider =
    process.env.OIDC_CLIENT_ID &&
        process.env.OIDC_CLIENT_SECRET &&
        (process.env.OIDC_DISCOVERY_URL ||
            process.env.OIDC_AUTHORIZATION_URL ||
            process.env.OIDC_TOKEN_URL)
        ? {
            providerId: process.env.OIDC_PROVIDER_ID ?? "oidc",
            discoveryUrl: process.env.OIDC_DISCOVERY_URL,
            issuer: process.env.OIDC_ISSUER,
            authorizationUrl: process.env.OIDC_AUTHORIZATION_URL,
            tokenUrl: process.env.OIDC_TOKEN_URL,
            userInfoUrl: process.env.OIDC_USERINFO_URL,
            clientId: process.env.OIDC_CLIENT_ID,
            clientSecret: process.env.OIDC_CLIENT_SECRET,
            scopes: (process.env.OIDC_SCOPES ?? "openid profile email")
                .split(" ")
                .filter(Boolean),
            pkce: process.env.OIDC_PKCE !== "false",
            disableSignUp: process.env.OIDC_DISABLE_SIGNUP === "true",
            overrideUserInfo: true,
        }
        : null;

export const auth = betterAuth({
    database: drizzleAdapter(db, {
        provider: "sqlite",
        schema: schema,
    }),

    emailAndPassword: {
        enabled: passwordSignInEnabled,
    },

    plugins: [
        apiKey({
            defaultPrefix: "ss_",
            enableMetadata: true,
            requireName: true,
            rateLimit: {
                enabled: process.env.API_KEY_RATE_LIMIT_ENABLED === "true",
                timeWindow: 1000,
                maxRequests: 5,
            },
        }),
        ...(oidcProvider ? [genericOAuth({ config: [oidcProvider] })] : []),
    ],
});
