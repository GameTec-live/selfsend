"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogIn } from "lucide-react";

import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

export function SignInForm({
    passwordEnabled,
    oidcProviderId,
    oidcProviderName,
}: {
    passwordEnabled: boolean;
    oidcProviderId: string | null;
    oidcProviderName: string;
}) {
    const router = useRouter();
    const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);

    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setPending(true);
        setError(null);

        const form = new FormData(event.currentTarget);
        const email = String(form.get("email") ?? "");
        const password = String(form.get("password") ?? "");
        const name = String(form.get("name") ?? email);

        const result =
            mode === "sign-up"
                ? await authClient.signUp.email({ email, password, name })
                : await authClient.signIn.email({ email, password });

        setPending(false);

        if (result.error) {
            setError(result.error.message ?? "Authentication failed.");
            return;
        }

        router.push("/");
        router.refresh();
    }

    async function signInWithOidc() {
        if (!oidcProviderId) return;

        setPending(true);
        setError(null);

        const result = await authClient.signIn.oauth2({
            providerId: oidcProviderId,
            callbackURL: "/",
        });

        setPending(false);

        if (result.error) {
            setError(result.error.message ?? "OIDC sign-in failed.");
        }
    }

    return (
        <div className="w-full max-w-sm space-y-6">
            <div>
                <h1 className="text-xl font-semibold">Selfsend</h1>
                <p className="text-sm text-muted-foreground">
                    Sign in to manage projects and Resend-compatible API keys.
                </p>
            </div>

            {oidcProviderId ? (
                <Button
                    type="button"
                    className="w-full"
                    onClick={signInWithOidc}
                    disabled={pending}
                >
                    <LogIn />
                    Sign in with {oidcProviderName}
                </Button>
            ) : null}

            {passwordEnabled && oidcProviderId ? (
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <div className="h-px flex-1 bg-border" />
                    <span>Email password</span>
                    <div className="h-px flex-1 bg-border" />
                </div>
            ) : null}

            {passwordEnabled ? (
                <>
                    <form onSubmit={submit} className="space-y-3">
                        {mode === "sign-up" ? (
                            <label className="block space-y-1 text-sm">
                                <span>Name</span>
                                <input
                                    name="name"
                                    className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                                    autoComplete="name"
                                />
                            </label>
                        ) : null}
                        <label className="block space-y-1 text-sm">
                            <span>Email</span>
                            <input
                                name="email"
                                type="email"
                                required
                                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                                autoComplete="email"
                            />
                        </label>
                        <label className="block space-y-1 text-sm">
                            <span>Password</span>
                            <input
                                name="password"
                                type="password"
                                required
                                minLength={8}
                                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                                autoComplete={
                                    mode === "sign-in"
                                        ? "current-password"
                                        : "new-password"
                                }
                            />
                        </label>

                        {error ? (
                            <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                                {error}
                            </p>
                        ) : null}

                        <Button disabled={pending} className="w-full">
                            {pending
                                ? "Working..."
                                : mode === "sign-in"
                                  ? "Sign in"
                                  : "Create account"}
                        </Button>
                    </form>

                    <button
                        type="button"
                        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
                        onClick={() =>
                            setMode(mode === "sign-in" ? "sign-up" : "sign-in")
                        }
                    >
                        {mode === "sign-in"
                            ? "Create the first account"
                            : "Use an existing account"}
                    </button>
                </>
            ) : null}

            {!passwordEnabled && !oidcProviderId ? (
                <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    No sign-in method is configured.
                </p>
            ) : null}

            {!passwordEnabled && error ? (
                <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {error}
                </p>
            ) : null}
        </div>
    );
}
