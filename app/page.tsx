import { randomUUID } from "crypto";
import { and, desc, eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { KeyRound, Mail, Plus, Settings, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SignOutButton } from "@/components/sign-out-button";
import { auth } from "@/lib/auth";
import { db } from "@/lib";
import { apikey, emails, projects } from "@/lib/db/schema";

function field(value: FormDataEntryValue | null) {
    const text = String(value ?? "").trim();
    return text.length ? text : null;
}

function metadataProjectId(value: string | null) {
    if (!value) return null;
    try {
        const metadata = JSON.parse(value);
        if (!metadata || typeof metadata !== "object") return null;
        return typeof metadata.projectId === "string" ? metadata.projectId : null;
    } catch {
        return null;
    }
}

async function requireSession() {
    const session = await auth.api.getSession({
        headers: await headers(),
    });

    if (!session) {
        redirect("/sign-in");
    }

    return session;
}

async function createProject(formData: FormData) {
    "use server";

    const session = await requireSession();
    const name = field(formData.get("name"));

    if (!name) return;

    await db.insert(projects).values({
        id: randomUUID(),
        userId: session.user.id,
        name,
        defaultFrom: field(formData.get("defaultFrom")),
        defaultReplyTo: field(formData.get("defaultReplyTo")),
    });

    revalidatePath("/");
}

async function updateProject(formData: FormData) {
    "use server";

    const session = await requireSession();
    const projectId = String(formData.get("projectId") ?? "");

    await db
        .update(projects)
        .set({
            name: field(formData.get("name")) ?? "Untitled project",
            defaultFrom: field(formData.get("defaultFrom")),
            defaultReplyTo: field(formData.get("defaultReplyTo")),
        })
        .where(and(eq(projects.id, projectId), eq(projects.userId, session.user.id)));

    revalidatePath("/");
}

async function deleteProject(formData: FormData) {
    "use server";

    const session = await requireSession();
    const projectId = String(formData.get("projectId") ?? "");

    await db
        .delete(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, session.user.id)));

    revalidatePath("/");
}

async function createApiKey(formData: FormData) {
    "use server";

    const session = await requireSession();
    const projectId = String(formData.get("projectId") ?? "");
    const name = field(formData.get("name")) ?? "API key";
    const [project] = await db
        .select()
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, session.user.id)))
        .limit(1);

    if (!project) return;

    const key = await auth.api.createApiKey({
        body: {
            userId: session.user.id,
            name,
            prefix: "ss_",
            metadata: { projectId },
        },
    });

    const cookieStore = await cookies();
    cookieStore.set(
        "created_api_key",
        JSON.stringify({ projectId, name, key: key.key }),
        {
            httpOnly: true,
            sameSite: "lax",
            maxAge: 300,
            path: "/",
        },
    );

    revalidatePath("/");
    redirect(`/?project=${projectId}`);
}

async function deleteApiKey(formData: FormData) {
    "use server";

    const session = await requireSession();
    const keyId = String(formData.get("keyId") ?? "");
    const projectId = String(formData.get("projectId") ?? "");

    const [key] = await db
        .select()
        .from(apikey)
        .where(and(eq(apikey.id, keyId), eq(apikey.referenceId, session.user.id)))
        .limit(1);

    if (key && metadataProjectId(key.metadata) === projectId) {
        await db.delete(apikey).where(eq(apikey.id, key.id));
    }

    revalidatePath("/");
}

export default async function Page({
    searchParams,
}: {
    searchParams: Promise<{ project?: string }>;
}) {
    const session = await requireSession();
    const params = await searchParams;
    const cookieStore = await cookies();
    const createdKey = cookieStore.get("created_api_key")?.value;
    const created = (() => {
        if (!createdKey) return null;
        try {
            const parsed = JSON.parse(createdKey);
            if (!parsed || typeof parsed !== "object") return null;
            if (
                typeof parsed.projectId !== "string" ||
                typeof parsed.name !== "string" ||
                typeof parsed.key !== "string"
            ) {
                return null;
            }
            return parsed;
        } catch {
            return null;
        }
    })();

    const userProjects = await db
        .select()
        .from(projects)
        .where(eq(projects.userId, session.user.id))
        .orderBy(desc(projects.createdAt));

    const selected =
        userProjects.find((project) => project.id === params.project) ??
        userProjects[0] ??
        null;

    const keys = selected
        ? (
            await db
                .select()
                .from(apikey)
                .where(eq(apikey.referenceId, session.user.id))
        ).filter((key) => metadataProjectId(key.metadata) === selected.id)
        : [];

    const recentEmails = selected
        ? await db
            .select()
            .from(emails)
            .where(eq(emails.projectId, selected.id))
            .orderBy(desc(emails.createdAt))
            .limit(12)
        : [];

    return (
        <main className="min-h-svh bg-background">
            <header className="border-b">
                <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
                    <div>
                        <h1 className="text-lg font-semibold">Selfsend</h1>
                        <p className="text-sm text-muted-foreground">
                            Resend-compatible SMTP API server
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="hidden text-sm text-muted-foreground sm:inline">
                            {session.user.email}
                        </span>
                        <SignOutButton />
                    </div>
                </div>
            </header>

            <div className="mx-auto grid max-w-7xl gap-6 px-6 py-6 lg:grid-cols-[280px_1fr]">
                <aside className="space-y-4">
                    <section className="rounded-lg border p-4">
                        <div className="mb-3 flex items-center gap-2 text-sm font-medium">
                            <Plus className="size-4" />
                            New project
                        </div>
                        <form action={createProject} className="space-y-2">
                            <input
                                name="name"
                                required
                                placeholder="Project name"
                                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                            />
                            <input
                                name="defaultFrom"
                                placeholder="Default from"
                                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                            />
                            <input
                                name="defaultReplyTo"
                                placeholder="Default reply-to"
                                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                            />
                            <Button className="w-full">Create</Button>
                        </form>
                    </section>

                    <nav className="space-y-1">
                        {userProjects.map((project) => (
                            <a
                                key={project.id}
                                href={`/?project=${project.id}`}
                                className={`block rounded-md border px-3 py-2 text-sm ${selected?.id === project.id
                                    ? "border-primary bg-muted"
                                    : "hover:bg-muted"
                                    }`}
                            >
                                <div className="font-medium">{project.name}</div>
                                <div className="truncate text-xs text-muted-foreground">
                                    {project.defaultFrom ?? "No default sender"}
                                </div>
                            </a>
                        ))}
                    </nav>
                </aside>

                {selected ? (
                    <div className="space-y-6">
                        {created && created.projectId === selected.id ? (
                            <section className="rounded-lg border border-primary/30 bg-muted p-4">
                                <div className="mb-1 text-sm font-medium">
                                    API key created: {created.name}
                                </div>
                                <code className="block overflow-x-auto rounded-md bg-background p-3 text-xs">
                                    {created.key}
                                </code>
                            </section>
                        ) : null}

                        <section className="rounded-lg border p-4">
                            <div className="mb-4 flex items-center gap-2 text-sm font-medium">
                                <Settings className="size-4" />
                                Project defaults
                            </div>
                            <form
                                action={updateProject}
                                className="grid gap-3 md:grid-cols-3"
                            >
                                <input
                                    type="hidden"
                                    name="projectId"
                                    value={selected.id}
                                />
                                <input
                                    name="name"
                                    defaultValue={selected.name}
                                    className="h-9 rounded-md border bg-background px-3 text-sm"
                                />
                                <input
                                    name="defaultFrom"
                                    defaultValue={selected.defaultFrom ?? ""}
                                    placeholder="Default from"
                                    className="h-9 rounded-md border bg-background px-3 text-sm"
                                />
                                <input
                                    name="defaultReplyTo"
                                    defaultValue={selected.defaultReplyTo ?? ""}
                                    placeholder="Default reply-to"
                                    className="h-9 rounded-md border bg-background px-3 text-sm"
                                />
                                <div className="flex gap-2 md:col-span-3">
                                    <Button>Save defaults</Button>
                                    <Button
                                        formAction={deleteProject}
                                        variant="destructive"
                                    >
                                        <Trash2 />
                                        Delete project
                                    </Button>
                                </div>
                            </form>
                        </section>

                        <section className="rounded-lg border p-4">
                            <div className="mb-4 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2 text-sm font-medium">
                                    <KeyRound className="size-4" />
                                    API keys
                                </div>
                                <code className="rounded-md bg-muted px-2 py-1 text-xs">
                                    RESEND_BASE_URL=http://localhost:3000
                                </code>
                            </div>
                            <form
                                action={createApiKey}
                                className="mb-4 flex flex-col gap-2 sm:flex-row"
                            >
                                <input
                                    type="hidden"
                                    name="projectId"
                                    value={selected.id}
                                />
                                <input
                                    name="name"
                                    required
                                    placeholder="Key name"
                                    className="h-9 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm"
                                />
                                <Button>
                                    <Plus />
                                    Generate key
                                </Button>
                            </form>
                            <div className="divide-y rounded-md border">
                                {keys.map((key) => (
                                    <div
                                        key={key.id}
                                        className="flex items-center justify-between gap-3 p-3 text-sm"
                                    >
                                        <div className="min-w-0">
                                            <div className="font-medium">
                                                {key.name}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {key.start ?? "ss_..."} ·{" "}
                                                {key.createdAt.toLocaleString()}
                                            </div>
                                        </div>
                                        <form action={deleteApiKey}>
                                            <input
                                                type="hidden"
                                                name="projectId"
                                                value={selected.id}
                                            />
                                            <input
                                                type="hidden"
                                                name="keyId"
                                                value={key.id}
                                            />
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                aria-label="Delete API key"
                                            >
                                                <Trash2 />
                                            </Button>
                                        </form>
                                    </div>
                                ))}
                                {keys.length === 0 ? (
                                    <div className="p-3 text-sm text-muted-foreground">
                                        No API keys yet.
                                    </div>
                                ) : null}
                            </div>
                        </section>

                        <section className="rounded-lg border p-4">
                            <div className="mb-4 flex items-center gap-2 text-sm font-medium">
                                <Mail className="size-4" />
                                Recent sends
                            </div>
                            <div className="divide-y rounded-md border">
                                {recentEmails.map((email) => (
                                    <div
                                        key={email.id}
                                        className="grid gap-1 p-3 text-sm md:grid-cols-[1fr_140px_120px]"
                                    >
                                        <div className="min-w-0">
                                            <div className="truncate font-medium">
                                                {email.subject}
                                            </div>
                                            <div className="truncate text-xs text-muted-foreground">
                                                {email.from} → {email.to.join(", ")}
                                            </div>
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            {email.lastEvent}
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            {email.createdAt.toLocaleString()}
                                        </div>
                                    </div>
                                ))}
                                {recentEmails.length === 0 ? (
                                    <div className="p-3 text-sm text-muted-foreground">
                                        No email activity yet.
                                    </div>
                                ) : null}
                            </div>
                        </section>
                    </div>
                ) : (
                    <section className="rounded-lg border p-8 text-sm text-muted-foreground">
                        Create a project to generate Resend-compatible API keys.
                    </section>
                )}
            </div>
        </main>
    );
}
