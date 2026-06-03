import { NextResponse } from "next/server";

export const runtime = "edge";

const JUDGE0_LANGUAGE_IDS: Record<string, number> = {
    "python": 71, // Python (3.8.1)
    "javascript": 63, // Node.js (12.14.0)
    "java": 62, // Java (OpenJDK 13.0.1)
    "cpp": 54 // C++ (GCC 9.2.0)
};

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { language, code } = body;

        if (!language || !code) {
            return NextResponse.json({ success: false, error: "Missing language or code" }, { status: 400 });
        }

        const normalizedLanguage = language.toLowerCase();
        const languageId = JUDGE0_LANGUAGE_IDS[normalizedLanguage];

        if (!languageId) {
            return NextResponse.json({ success: false, error: `Unsupported language: ${language}` }, { status: 400 });
        }

        // Use Judge0 Public CE Instance with a strict timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000); // 6s timeout for Judge0

        const response = await fetch("https://ce.judge0.com/submissions?base64_encoded=false&wait=true", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                source_code: code,
                language_id: languageId,
                cpu_time_limit: 5,
                memory_limit: 128000
            }),
            signal: controller.signal
        }).finally(() => {
            clearTimeout(timeoutId);
        });

        const data = await response.json();

        // If Judge0 API rate limits or errors
        if (!response.ok) {
             const errorMsg = data.message || data.error || "Execution service unavailable";
             return NextResponse.json({ success: false, error: typeof errorMsg === 'object' ? JSON.stringify(errorMsg) : errorMsg }, { status: response.status });
        }

        // Parse Judge0 status
        const isError = data.status?.id !== 3; // 3 is "Accepted"

        // Sanitize outputs to prevent payload too large crashes
        const MAX_OUTPUT = 10000;
        const truncate = (str: string | null) => (str && str.length > MAX_OUTPUT ? str.substring(0, MAX_OUTPUT) + "\n...[Output Truncated]" : str) || "";

        return NextResponse.json({
            success: true,
            execution: {
                stdout: truncate(data.stdout),
                stderr: truncate(data.stderr),
                compileError: truncate(data.compile_output),
                exitCode: isError ? 1 : 0
            }
        });

    } catch (error: unknown) {
        if (error instanceof Error && error.name === 'AbortError') {
             return NextResponse.json({ success: false, error: "Execution timed out (Judge0 server took too long)" }, { status: 504 });
        }
        const errorMsg = error instanceof Error ? error.message : (typeof error === 'object' ? JSON.stringify(error) : String(error));
        return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
    }
}
