import { NextResponse } from "next/server";

export const runtime = "edge";

export async function GET() {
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
