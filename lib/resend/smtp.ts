import nodemailer from "nodemailer";
import type Mail from "nodemailer/lib/mailer";

import type { ResendAttachmentInput } from "./types";

function smtpPort() {
    const raw = process.env.SMTP_PORT;
    if (!raw) return 587;
    const port = Number(raw);
    if (!Number.isInteger(port) || port <= 0) {
        throw new Error("SMTP_PORT must be a positive integer.");
    }
    return port;
}

export function createTransport() {
    if (!process.env.SMTP_HOST) {
        throw new Error("SMTP_HOST is not configured.");
    }

    return nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: smtpPort(),
        secure: process.env.SMTP_SECURE === "true",
        auth: process.env.SMTP_USER
            ? {
                  user: process.env.SMTP_USER,
                  pass: process.env.SMTP_PASSWORD,
              }
            : undefined,
    });
}

export function toNodemailerAttachments(attachments: ResendAttachmentInput[]) {
    return attachments.map<Mail.Attachment>((attachment) => {
        const content = attachment.content
            ? Buffer.from(attachment.content, "base64")
            : undefined;
        const contentDisposition =
            attachment.content_disposition === "inline" ? "inline" : "attachment";

        return {
            filename: attachment.filename,
            path: attachment.path,
            content,
            contentType: attachment.content_type,
            cid: attachment.content_id,
            contentDisposition,
        };
    });
}

export function attachmentSize(attachment: ResendAttachmentInput) {
    if (!attachment.content) return 0;
    return Buffer.byteLength(Buffer.from(attachment.content, "base64"));
}
