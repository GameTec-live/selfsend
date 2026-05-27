import { notFound } from "@/lib/resend/errors";

export async function POST() {
    return notFound("Scheduled email cancellation is not supported.");
}
