export type ResendAddress = string | string[];

export type ResendAttachmentInput = {
    content?: string;
    filename?: string;
    path?: string;
    content_type?: string;
    content_id?: string;
    content_disposition?: string;
};

export type ResendTag = {
    name: string;
    value: string;
};

export type SendEmailInput = {
    from?: string;
    to?: ResendAddress;
    subject?: string;
    bcc?: ResendAddress;
    cc?: ResendAddress;
    reply_to?: ResendAddress;
    html?: string;
    text?: string;
    headers?: Record<string, string>;
    attachments?: ResendAttachmentInput[];
    tags?: ResendTag[];
    scheduled_at?: string;
    react?: unknown;
    template?: unknown;
};
