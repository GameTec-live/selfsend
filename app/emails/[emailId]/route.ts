import { NextResponse } from "next/server";

import { authenticateResendRequest } from "@/lib/resend/auth";
import { forbidden, notFound, unauthorized } from "@/lib/resend/errors";
import { getProjectEmail, serializeEmail } from "@/lib/resend/service";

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

    return NextResponse.json(serializeEmail(email));
}

export async function PATCH() {
    return notFound("Scheduled email updates are not supported.");
}
