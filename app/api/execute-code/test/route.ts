import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/api-guard";

export const runtime = "nodejs";

export async function GET() {
    // Debug/self-test route: runs real LLM/provider chains. Never exposed in
    // production, and authenticated everywhere else.
    if (process.env.NODE_ENV === "production") {
        return new NextResponse(null, { status: 404 });
    }
    const debugAuth = await requireUser();
    if (debugAuth.response) return debugAuth.response;

    try {
        // Test Python
        const pythonResponse = await fetch("http://localhost:3000/api/execute-code", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                language: "python",
                code: "print('Hello Python Execution')"
            })
        });
        const pythonData = await pythonResponse.json();

        // Test Infinite Loop (should timeout via Piston)
        const infiniteLoopResponse = await fetch("http://localhost:3000/api/execute-code", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                language: "javascript",
                code: "while(true){}"
            })
        });
        const infiniteData = await infiniteLoopResponse.json();

        return NextResponse.json({
            success: true,
            pythonTest: pythonData,
            timeoutTest: infiniteData
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
