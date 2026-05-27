import { NextResponse } from "next/server";

import { authenticateResendRequest } from "@/lib/resend/auth";
import { forbidden, resendError, unauthorized } from "@/lib/resend/errors";
import {
    listProjectEmails,
    sendEmailForProject,
    serializeEmailListItem,
} from "@/lib/resend/service";
import type { SendEmailInput } from "@/lib/resend/types";

export async function POST(request: Request) {
    const auth = await authenticateResendRequest(request);

    if ("error" in auth) {
        return auth.error === "missing" ? unauthorized() : forbidden();
    }

    const body = (await request.json().catch(() => null)) as SendEmailInput | null;

    if (!body || typeof body !== "object") {
        return resendError(400, "Request body must be a JSON object.");
    }

    const result = await sendEmailForProject(
        auth,
        body,
        request.headers.get("idempotency-key"),
    );

    if ("error" in result) {
        return resendError(result.status ?? 500, result.error ?? "Request failed.");
    }

    return NextResponse.json(result.data);
}

export async function GET(request: Request) {
    const auth = await authenticateResendRequest(request);

    if ("error" in auth) {
        return auth.error === "missing" ? unauthorized() : forbidden();
    }

    const url = new URL(request.url);
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), 100);
    const sent = await listProjectEmails(auth.project.id, limit);

    return NextResponse.json({
        object: "list",
        has_more: false,
        data: sent.map(serializeEmailListItem),
    });
}
