import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/api-guard";

export const runtime = "nodejs";
const pdfParse = require("pdf-parse/lib/pdf-parse.js");

export async function POST(req: Request) {
    try {
        // AuthN: PDF parsing of uploaded files must not be publicly reachable.
        const auth = await requireUser();
        if (auth.response) return auth.response;

        const formData = await req.formData();
        const file = formData.get("resume") as File;

        if (!file) {
            return NextResponse.json(
                { error: "No file uploaded" },
                { status: 400 }
            );
        }

        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        const parsed = await pdfParse(buffer);

        const cleanText = parsed.text ? parsed.text.trim().replace(/\s+/g, ' ') : "";

        if (cleanText.length < 50) {
            return NextResponse.json(
                { error: "Could not extract sufficient text from PDF. Please ensure it is a text-based PDF, not an image." },
                { status: 400 }
            );
        }

        return NextResponse.json({
            text: cleanText,
        });

    } catch (error) {
        console.error("Resume processing error:", error);
        return NextResponse.json(
            { error: "Resume parsing failed" },
            { status: 500 }
        );
    }
}