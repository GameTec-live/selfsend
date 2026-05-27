import { createHash } from "crypto";

import type { SendEmailInput } from "./types";

function configuredSenderPatterns() {
    return (process.env.ALLOWED_SENDERS ?? "")
        .split(",")
        .map((pattern) => pattern.trim().toLowerCase())
        .filter(Boolean);
}

function senderAddress(value: string) {
    const match = value.match(/<([^<>]+)>/);
    return (match?.[1] ?? value).trim().toLowerCase();
}

function globToRegExp(pattern: string) {
    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`^${escaped.replaceAll("*", ".*")}$`, "i");
}

function senderAllowed(from: string) {
    const patterns = configuredSenderPatterns();
    if (!patterns.length) return true;

    const address = senderAddress(from);
    const domain = address.includes("@") ? `@${address.split("@").at(-1)}` : "";

    return patterns.some((pattern) => {
        if (pattern.startsWith("@")) return globToRegExp(pattern).test(domain);
        return globToRegExp(pattern).test(address);
    });
}

export function asArray(value: string | string[] | undefined) {
    if (value === undefined) return undefined;
    return Array.isArray(value) ? value : [value];
}

export function requestHash(value: unknown) {
    return createHash("sha256")
        .update(JSON.stringify(value))
        .digest("base64url");
}

export function normalizeSendInput(
    input: SendEmailInput,
    defaults: { from?: string | null; replyTo?: string | null },
) {
    const from = input.from ?? defaults.from ?? process.env.SMTP_FROM;
    const to = asArray(input.to);
    const cc = asArray(input.cc);
    const bcc = asArray(input.bcc);
    const replyTo = asArray(input.reply_to ?? defaults.replyTo ?? undefined);

    if (!from) return { error: "Missing required `from` field." };
    if (!senderAllowed(from)) {
        return { error: "`from` is not allowed by this server." };
    }
    if (!to?.length) return { error: "Missing required `to` field." };
    if (to.length > 50) return { error: "`to` must contain 50 recipients or fewer." };
    if (!input.subject) return { error: "Missing required `subject` field." };
    if (!input.html && !input.text) {
        return { error: "Either `html` or `text` must be provided." };
    }
    if (input.scheduled_at) {
        return { error: "`scheduled_at` is not supported by this SMTP backend." };
    }
    if (input.template) {
        return { error: "`template` sending is not supported by this SMTP backend." };
    }
    if (input.react) {
        return {
            error: "`react` payloads must be rendered by the SDK before calling this API.",
        };
    }

    return {
        data: {
            from,
            to,
            cc,
            bcc,
            replyTo,
            subject: input.subject,
            html: input.html,
            text: input.text,
            headers: input.headers,
            attachments: input.attachments ?? [],
            tags: input.tags ?? [],
        },
    };
}
