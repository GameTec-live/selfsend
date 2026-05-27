import { relations, sql } from "drizzle-orm";
import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";

export const user = sqliteTable("user", {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: integer("email_verified", { mode: "boolean" })
        .default(false)
        .notNull(),
    image: text("image"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
        .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
        .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
        .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
        .$onUpdate(() => /* @__PURE__ */ new Date())
        .notNull(),
});

export const session = sqliteTable(
    "session",
    {
        id: text("id").primaryKey(),
        expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
        token: text("token").notNull().unique(),
        createdAt: integer("created_at", { mode: "timestamp_ms" })
            .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
            .notNull(),
        updatedAt: integer("updated_at", { mode: "timestamp_ms" })
            .$onUpdate(() => /* @__PURE__ */ new Date())
            .notNull(),
        ipAddress: text("ip_address"),
        userAgent: text("user_agent"),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),
    },
    (table) => [index("session_userId_idx").on(table.userId)],
);

export const account = sqliteTable(
    "account",
    {
        id: text("id").primaryKey(),
        accountId: text("account_id").notNull(),
        providerId: text("provider_id").notNull(),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),
        accessToken: text("access_token"),
        refreshToken: text("refresh_token"),
        idToken: text("id_token"),
        accessTokenExpiresAt: integer("access_token_expires_at", {
            mode: "timestamp_ms",
        }),
        refreshTokenExpiresAt: integer("refresh_token_expires_at", {
            mode: "timestamp_ms",
        }),
        scope: text("scope"),
        password: text("password"),
        createdAt: integer("created_at", { mode: "timestamp_ms" })
            .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
            .notNull(),
        updatedAt: integer("updated_at", { mode: "timestamp_ms" })
            .$onUpdate(() => /* @__PURE__ */ new Date())
            .notNull(),
    },
    (table) => [index("account_userId_idx").on(table.userId)],
);

export const verification = sqliteTable(
    "verification",
    {
        id: text("id").primaryKey(),
        identifier: text("identifier").notNull(),
        value: text("value").notNull(),
        expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
        createdAt: integer("created_at", { mode: "timestamp_ms" })
            .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
            .notNull(),
        updatedAt: integer("updated_at", { mode: "timestamp_ms" })
            .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
            .$onUpdate(() => /* @__PURE__ */ new Date())
            .notNull(),
    },
    (table) => [index("verification_identifier_idx").on(table.identifier)],
);

export const apikey = sqliteTable(
    "apikey",
    {
        id: text("id").primaryKey(),
        configId: text("config_id").default("default").notNull(),
        name: text("name"),
        start: text("start"),
        referenceId: text("reference_id").notNull(),
        prefix: text("prefix"),
        key: text("key").notNull(),
        refillInterval: integer("refill_interval"),
        refillAmount: integer("refill_amount"),
        lastRefillAt: integer("last_refill_at", { mode: "timestamp_ms" }),
        enabled: integer("enabled", { mode: "boolean" }).default(true),
        rateLimitEnabled: integer("rate_limit_enabled", {
            mode: "boolean",
        }).default(true),
        rateLimitTimeWindow: integer("rate_limit_time_window"),
        rateLimitMax: integer("rate_limit_max"),
        requestCount: integer("request_count").default(0),
        remaining: integer("remaining"),
        lastRequest: integer("last_request", { mode: "timestamp_ms" }),
        expiresAt: integer("expires_at", { mode: "timestamp_ms" }),
        createdAt: integer("created_at", { mode: "timestamp_ms" })
            .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
            .notNull(),
        updatedAt: integer("updated_at", { mode: "timestamp_ms" })
            .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
            .$onUpdate(() => /* @__PURE__ */ new Date())
            .notNull(),
        permissions: text("permissions"),
        metadata: text("metadata"),
    },
    (table) => [
        index("apikey_config_id_idx").on(table.configId),
        index("apikey_reference_id_idx").on(table.referenceId),
        index("apikey_key_idx").on(table.key),
    ],
);

export const projects = sqliteTable(
    "projects",
    {
        id: text("id").primaryKey(),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),
        name: text("name").notNull(),
        defaultFrom: text("default_from"),
        defaultReplyTo: text("default_reply_to"),
        createdAt: integer("created_at", { mode: "timestamp_ms" })
            .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
            .notNull(),
        updatedAt: integer("updated_at", { mode: "timestamp_ms" })
            .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
            .$onUpdate(() => /* @__PURE__ */ new Date())
            .notNull(),
    },
    (table) => [index("projects_user_id_idx").on(table.userId)],
);

export const emails = sqliteTable(
    "emails",
    {
        id: text("id").primaryKey(),
        projectId: text("project_id")
            .notNull()
            .references(() => projects.id, { onDelete: "cascade" }),
        apiKeyId: text("api_key_id"),
        from: text("from").notNull(),
        to: text("to", { mode: "json" }).$type<string[]>().notNull(),
        cc: text("cc", { mode: "json" }).$type<string[]>(),
        bcc: text("bcc", { mode: "json" }).$type<string[]>(),
        replyTo: text("reply_to", { mode: "json" }).$type<string[]>(),
        subject: text("subject").notNull(),
        html: text("html"),
        text: text("text"),
        headers: text("headers", { mode: "json" }).$type<Record<string, string>>(),
        tags: text("tags", { mode: "json" }).$type<{ name: string; value: string }[]>(),
        lastEvent: text("last_event").default("sent").notNull(),
        scheduledAt: text("scheduled_at"),
        smtpMessageId: text("smtp_message_id"),
        error: text("error"),
        createdAt: integer("created_at", { mode: "timestamp_ms" })
            .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
            .notNull(),
        updatedAt: integer("updated_at", { mode: "timestamp_ms" })
            .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
            .$onUpdate(() => /* @__PURE__ */ new Date())
            .notNull(),
    },
    (table) => [
        index("emails_project_id_idx").on(table.projectId),
        index("emails_api_key_id_idx").on(table.apiKeyId),
    ],
);

export const attachments = sqliteTable(
    "attachments",
    {
        id: text("id").primaryKey(),
        emailId: text("email_id")
            .notNull()
            .references(() => emails.id, { onDelete: "cascade" }),
        filename: text("filename").notNull(),
        contentType: text("content_type"),
        contentId: text("content_id"),
        contentDisposition: text("content_disposition").default("attachment"),
        content: text("content"),
        size: integer("size").notNull(),
        createdAt: integer("created_at", { mode: "timestamp_ms" })
            .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
            .notNull(),
    },
    (table) => [index("attachments_email_id_idx").on(table.emailId)],
);

export const idempotencyKeys = sqliteTable(
    "idempotency_keys",
    {
        id: text("id").primaryKey(),
        projectId: text("project_id")
            .notNull()
            .references(() => projects.id, { onDelete: "cascade" }),
        apiKeyId: text("api_key_id"),
        idempotencyKey: text("idempotency_key").notNull(),
        requestHash: text("request_hash").notNull(),
        response: text("response", { mode: "json" }).$type<unknown>().notNull(),
        expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
        createdAt: integer("created_at", { mode: "timestamp_ms" })
            .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
            .notNull(),
    },
    (table) => [
        index("idempotency_project_key_idx").on(
            table.projectId,
            table.idempotencyKey,
        ),
    ],
);

export const userRelations = relations(user, ({ many }) => ({
    sessions: many(session),
    accounts: many(account),
    projects: many(projects),
}));

export const sessionRelations = relations(session, ({ one }) => ({
    user: one(user, {
        fields: [session.userId],
        references: [user.id],
    }),
}));

export const accountRelations = relations(account, ({ one }) => ({
    user: one(user, {
        fields: [account.userId],
        references: [user.id],
    }),
}));

export const projectRelations = relations(projects, ({ one, many }) => ({
    user: one(user, {
        fields: [projects.userId],
        references: [user.id],
    }),
    emails: many(emails),
}));

export const emailRelations = relations(emails, ({ one, many }) => ({
    project: one(projects, {
        fields: [emails.projectId],
        references: [projects.id],
    }),
    attachments: many(attachments),
}));

export const attachmentRelations = relations(attachments, ({ one }) => ({
    email: one(emails, {
        fields: [attachments.emailId],
        references: [emails.id],
    }),
}));
