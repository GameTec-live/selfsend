import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { db } from "@/lib";
import { apikey } from "@/lib/db/schema";
import { authenticateResendRequest } from "@/lib/resend/auth";
import { forbidden, unauthorized } from "@/lib/resend/errors";

function parseMetadata(value: string | null) {
    if (!value) return null;
    try {
        const metadata = JSON.parse(value);
        return metadata && typeof metadata === "object" ? metadata : null;
    } catch {
        return null;
    }
}

function isProjectKey(value: string | null, projectId: string) {
    return parseMetadata(value)?.projectId === projectId;
}

function serializeKey(key: typeof apikey.$inferSelect) {
    return {
        id: key.id,
        name: key.name,
        created_at: key.createdAt.toISOString(),
        last_used_at: key.lastRequest?.toISOString() ?? null,
    };
}

export async function GET(request: Request) {
    const apiAuth = await authenticateResendRequest(request);

    if ("error" in apiAuth) {
        return apiAuth.error === "missing" ? unauthorized() : forbidden();
    }

    const rows = await db
        .select()
        .from(apikey)
        .where(eq(apikey.referenceId, apiAuth.key.referenceId));

    return NextResponse.json({
        object: "list",
        has_more: false,
        data: rows
            .filter((key) => isProjectKey(key.metadata, apiAuth.project.id))
            .map(serializeKey),
    });
}

export async function POST(request: Request) {
    const apiAuth = await authenticateResendRequest(request);

    if ("error" in apiAuth) {
        return apiAuth.error === "missing" ? unauthorized() : forbidden();
    }

    const body = await request.json().catch(() => null);

    const name =
        body && typeof body === "object" && "name" in body
            ? String(body.name || "API key")
            : "API key";

    const key = await auth.api.createApiKey({
        body: {
            userId: apiAuth.key.referenceId,
            name,
            prefix: "ss_",
            metadata: { projectId: apiAuth.project.id },
        },
    });

    return NextResponse.json(
        {
            id: key.id,
            token: key.key,
        },
        { status: 201 },
    );
}
