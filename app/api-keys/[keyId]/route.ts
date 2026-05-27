import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/lib";
import { apikey } from "@/lib/db/schema";
import { authenticateResendRequest } from "@/lib/resend/auth";
import { forbidden, notFound, unauthorized } from "@/lib/resend/errors";

function parseMetadata(value: string | null) {
    if (!value) return null;
    try {
        const metadata = JSON.parse(value);
        return metadata && typeof metadata === "object" ? metadata : null;
    } catch {
        return null;
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ keyId: string }> },
) {
    const apiAuth = await authenticateResendRequest(request);

    if ("error" in apiAuth) {
        return apiAuth.error === "missing" ? unauthorized() : forbidden();
    }

    const { keyId } = await params;
    const [key] = await db
        .select()
        .from(apikey)
        .where(
            and(
                eq(apikey.id, keyId),
                eq(apikey.referenceId, apiAuth.key.referenceId),
            ),
        )
        .limit(1);

    if (!key || parseMetadata(key.metadata)?.projectId !== apiAuth.project.id) {
        return notFound("API key not found.");
    }

    await db.delete(apikey).where(eq(apikey.id, key.id));

    return NextResponse.json({ object: "api_key", id: key.id, deleted: true });
}
