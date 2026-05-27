import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { db } from "@/lib";
import { attachments } from "@/lib/db/schema";
import { authenticateResendRequest } from "@/lib/resend/auth";
import { forbidden, notFound, unauthorized } from "@/lib/resend/errors";
import { getProjectEmail } from "@/lib/resend/service";

export async function GET(
    request: Request,
    { params }: { params: Promise<{ emailId: string }> },
) {
    const auth = await authenticateResendRequest(request);

    if ("error" in auth) {
        return auth.error === "missing" ? unauthorized() : forbidden();
    }

    const { emailId } = await params;
    const email = await getProjectEmail(auth.project.id, emailId);

    if (!email) {
        return notFound("Email not found.");
    }

    const rows = await db
        .select()
        .from(attachments)
        .where(eq(attachments.emailId, email.id));

    return NextResponse.json({
        object: "list",
        has_more: false,
        data: rows.map((attachment) => ({
            id: attachment.id,
            filename: attachment.filename,
            content_type: attachment.contentType,
            content_id: attachment.contentId,
            content_disposition: attachment.contentDisposition,
            size: attachment.size,
        })),
    });
}
