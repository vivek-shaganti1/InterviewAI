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

        // Bound the work before doing any of it: pdf-parse is synchronous and
        // CPU-bound, so an unbounded upload is a trivial way to pin a serverless
        // instance. Nothing upstream enforced a size or type limit.
        const MAX_RESUME_BYTES = 10 * 1024 * 1024; // 10 MB
        if (file.size > MAX_RESUME_BYTES) {
            return NextResponse.json(
                { error: "Resume exceeds the 10 MB limit." },
                { status: 413 }
            );
        }

        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);

        // Trust the magic bytes, not the client-supplied MIME type or filename.
        if (buffer.subarray(0, 5).toString("latin1") !== "%PDF-") {
            return NextResponse.json(
                { error: "Unsupported file type. Please upload a PDF." },
                { status: 415 }
            );
        }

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