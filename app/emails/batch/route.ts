import { NextResponse } from "next/server";

import { authenticateResendRequest } from "@/lib/resend/auth";
import { forbidden, resendError, unauthorized } from "@/lib/resend/errors";
import { sendEmailForProject } from "@/lib/resend/service";
import type { SendEmailInput } from "@/lib/resend/types";

export async function POST(request: Request) {
    const auth = await authenticateResendRequest(request);

    if ("error" in auth) {
        return auth.error === "missing" ? unauthorized() : forbidden();
    }

    const body = (await request.json().catch(() => null)) as
        | SendEmailInput[]
        | null;

    if (!Array.isArray(body)) {
        return resendError(400, "Request body must be an array.");
    }

    if (body.length > 100) {
        return resendError(400, "Batch requests can contain at most 100 emails.");
    }

    if (body.some((item) => item.attachments?.length)) {
        return resendError(
            400,
            "`attachments` are not supported by Resend batch sending.",
        );
    }

    if (body.some((item) => item.scheduled_at)) {
        return resendError(
            400,
            "`scheduled_at` is not supported by Resend batch sending.",
        );
    }

    const data = [];

    for (const item of body) {
        const result = await sendEmailForProject(auth, item);

        if ("error" in result) {
            return resendError(
                result.status ?? 500,
                result.error ?? "Request failed.",
            );
        }

        data.push(result.data);
    }

    return NextResponse.json({ data });
}
