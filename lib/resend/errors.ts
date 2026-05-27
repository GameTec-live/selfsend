import { NextResponse } from "next/server";

export function resendError(
    statusCode: number,
    message: string,
    name = "validation_error",
) {
    return NextResponse.json(
        {
            name,
            message,
            statusCode,
        },
        { status: statusCode },
    );
}

export function notFound(message = "The requested resource was not found.") {
    return resendError(404, message, "not_found");
}

export function unauthorized(message = "Missing API key.") {
    return resendError(401, message, "missing_api_key");
}

export function forbidden(message = "Invalid API key.") {
    return resendError(403, message, "invalid_api_key");
}
