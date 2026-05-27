import type { NextConfig } from "next";

const nextConfig = {
    output: "standalone",
    outputFileTracingIncludes: {
        "/*": ["./drizzle/**/*"],
    },
} satisfies NextConfig;

export default nextConfig;
