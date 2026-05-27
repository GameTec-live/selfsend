import { randomUUID } from "crypto";
import { and, desc, eq, gt } from "drizzle-orm";

import { db } from "@/lib";
import {
    attachments,
    emails,
    idempotencyKeys,
} from "@/lib/db/schema";

import { attachmentSize, createTransport, toNodemailerAttachments } from "./smtp";
import type { authenticateResendRequest } from "./auth";
import type { SendEmailInput } from "./types";
import { normalizeSendInput, requestHash } from "./validation";

type ApiProject = Exclude<
    Awaited<ReturnType<typeof authenticateResendRequest>>,
    { error: string }
>;

export function serializeEmail(email: typeof emails.$inferSelect) {
    return {
        object: "email",
        id: email.id,
        to: email.to,
        from: email.from,
        created_at: email.createdAt.toISOString(),
        subject: email.subject,
        html: email.html,
        text: email.text,
        bcc: email.bcc ?? [],
        cc: email.cc ?? [],
        reply_to: email.replyTo ?? [],
        last_event: email.lastEvent,
        scheduled_at: email.scheduledAt,
        tags: email.tags ?? [],
    };
}

export function serializeEmailListItem(email: typeof emails.$inferSelect) {
    return {
        id: email.id,
        to: email.to,
        from: email.from,
        created_at: email.createdAt.toISOString(),
        subject: email.subject,
        bcc: email.bcc ?? null,
        cc: email.cc ?? null,
        reply_to: email.replyTo ?? null,
        last_event: email.lastEvent,
        scheduled_at: email.scheduledAt,
    };
}

export async function listProjectEmails(projectId: string, limit = 100) {
    return db
        .select()
        .from(emails)
        .where(eq(emails.projectId, projectId))
        .orderBy(desc(emails.createdAt))
        .limit(limit);
}

export async function getProjectEmail(projectId: string, emailId: string) {
    const [email] = await db
        .select()
        .from(emails)
        .where(and(eq(emails.projectId, projectId), eq(emails.id, emailId)))
        .limit(1);

    return email;
}

export async function sendEmailForProject(
    authContext: ApiProject,
    input: SendEmailInput,
    idempotencyKey?: string | null,
) {
    const normalized = normalizeSendInput(input, {
        from: authContext.project.defaultFrom,
        replyTo: authContext.project.defaultReplyTo,
    });

    if ("error" in normalized) {
        return { error: normalized.error, status: 400 };
    }

    const hash = requestHash(input);

    if (idempotencyKey) {
        const [existing] = await db
            .select()
            .from(idempotencyKeys)
            .where(
                and(
                    eq(idempotencyKeys.projectId, authContext.project.id),
                    eq(idempotencyKeys.idempotencyKey, idempotencyKey),
                    gt(idempotencyKeys.expiresAt, new Date()),
                ),
            )
            .limit(1);

        if (existing) {
            if (existing.requestHash !== hash) {
                return {
                    error: "Idempotency-Key was already used with a different request body.",
                    status: 409,
                };
            }

            return { data: existing.response };
        }
    }

    const messageId = randomUUID();
    const mail = normalized.data;

    try {
        const result = await createTransport().sendMail({
            envelope: {
                from: mail.from,
                to: [...mail.to, ...(mail.cc ?? []), ...(mail.bcc ?? [])],
            },
            messageId: `<${messageId}@selfsend.local>`,
            from: mail.from,
            to: mail.to,
            cc: mail.cc,
            bcc: mail.bcc,
            replyTo: mail.replyTo,
            subject: mail.subject,
            html: mail.html,
            text: mail.text,
            headers: mail.headers,
            attachments: toNodemailerAttachments(mail.attachments),
        });

        await db.insert(emails).values({
            id: messageId,
            projectId: authContext.project.id,
            apiKeyId: authContext.key.id,
            from: mail.from,
            to: mail.to,
            cc: mail.cc,
            bcc: mail.bcc,
            replyTo: mail.replyTo,
            subject: mail.subject,
            html: mail.html,
            text: mail.text,
            headers: mail.headers,
            tags: mail.tags,
            lastEvent: "sent",
            smtpMessageId: result.messageId,
        });

        if (mail.attachments.length) {
            await db.insert(attachments).values(
                mail.attachments.map((attachment) => ({
                    id: randomUUID(),
                    emailId: messageId,
                    filename: attachment.filename ?? "attachment",
                    contentType: attachment.content_type,
                    contentId: attachment.content_id,
                    contentDisposition:
                        attachment.content_disposition ?? "attachment",
                    content: attachment.content,
                    size: attachmentSize(attachment),
                })),
            );
        }

        const response = { id: messageId };

        if (idempotencyKey) {
            await db.insert(idempotencyKeys).values({
                id: randomUUID(),
                projectId: authContext.project.id,
                apiKeyId: authContext.key.id,
                idempotencyKey,
                requestHash: hash,
                response,
                expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            });
        }

        return { data: response };
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "SMTP delivery failed.";

        await db.insert(emails).values({
            id: messageId,
            projectId: authContext.project.id,
            apiKeyId: authContext.key.id,
            from: mail.from,
            to: mail.to,
            cc: mail.cc,
            bcc: mail.bcc,
            replyTo: mail.replyTo,
            subject: mail.subject,
            html: mail.html,
            text: mail.text,
            headers: mail.headers,
            tags: mail.tags,
            lastEvent: "failed",
            error: message,
        });

        return { error: message, status: 500 };
    }
}
