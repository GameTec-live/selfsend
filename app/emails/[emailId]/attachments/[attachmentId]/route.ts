import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";

import { db } from "@/lib";
import { attachments } from "@/lib/db/schema";
import { authenticateResendRequest } from "@/lib/resend/auth";
import { forbidden, notFound, unauthorized } from "@/lib/resend/errors";
import { getProjectEmail } from "@/lib/resend/service";

export async function GET(
    request: Request,
    { params }: { params: Promise<{ emailId: string; attachmentId: string }> },
) {
    const auth = await authenticateResendRequest(request);

    if ("error" in auth) {
        return auth.error === "missing" ? unauthorized() : forbidden();
    }

    const { emailId, attachmentId } = await params;
    const email = await getProjectEmail(auth.project.id, emailId);

    if (!email) {
        return notFound("Email not found.");
    }

    const [attachment] = await db
        .select()
        .from(attachments)
        .where(
            and(
                eq(attachments.emailId, email.id),
                eq(attachments.id, attachmentId),
            ),
        )
        .limit(1);

    if (!attachment) {
        return notFound("Attachment not found.");
    }

    return NextResponse.json({
        object: "attachment",
        id: attachment.id,
        filename: attachment.filename,
        content_type: attachment.contentType,
        content_id: attachment.contentId,
        content_disposition: attachment.contentDisposition,
        size: attachment.size,
        content: attachment.content,
    });
}
