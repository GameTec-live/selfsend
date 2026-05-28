import { SignInForm } from "./sign-in-form";

export const dynamic = "force-dynamic";

export default function SignInPage() {
    const passwordEnabled = process.env.DISABLE_PASSWORD_SIGNIN !== "true";
    const oidcProviderId =
        process.env.OIDC_CLIENT_ID &&
        process.env.OIDC_CLIENT_SECRET &&
        (process.env.OIDC_DISCOVERY_URL ||
            process.env.OIDC_AUTHORIZATION_URL ||
            process.env.OIDC_TOKEN_URL)
            ? (process.env.OIDC_PROVIDER_ID ?? "oidc")
            : null;

    return (
        <main className="flex min-h-svh items-center justify-center p-6">
            <SignInForm
                passwordEnabled={passwordEnabled}
                oidcProviderId={oidcProviderId}
                oidcProviderName={process.env.OIDC_PROVIDER_NAME ?? "OIDC"}
            />
        </main>
    );
}
