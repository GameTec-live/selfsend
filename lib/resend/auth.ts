import { and, eq } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { db } from "@/lib";
import { projects } from "@/lib/db/schema";

function bearerToken(request: Request) {
    const authorization = request.headers.get("authorization");
    if (!authorization) return null;
    const [scheme, token] = authorization.split(" ");
    if (scheme?.toLowerCase() !== "bearer" || !token) return null;
    return token;
}

function projectIdFromMetadata(metadata: unknown) {
    if (!metadata || typeof metadata !== "object") return null;
    const projectId = (metadata as Record<string, unknown>).projectId;
    return typeof projectId === "string" ? projectId : null;
}

export async function authenticateResendRequest(request: Request) {
    const token = bearerToken(request);

    if (!token) {
        return { error: "missing" as const };
    }

    const result = await auth.api.verifyApiKey({
        body: { key: token },
    });

    if (!result.valid || !result.key) {
        return { error: "invalid" as const };
    }

    const key = result.key;
    const projectId = projectIdFromMetadata(key.metadata);

    if (!projectId) {
        return { error: "invalid" as const };
    }

    const [project] = await db
        .select()
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, key.referenceId)))
        .limit(1);

    if (!project) {
        return { error: "invalid" as const };
    }

    return { key, project };
}
