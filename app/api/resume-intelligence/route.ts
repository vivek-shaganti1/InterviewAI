import { NextResponse } from "next/server";
import { generateResumeIntelligence } from "@/lib/resume/engine";

export const runtime = "nodejs";
const pdfParse = require("pdf-parse/lib/pdf-parse.js");

export async function POST(req: Request) {
    try {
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
        
        let parsed;
        try {
            parsed = await pdfParse(buffer);
        } catch (parseError) {
            console.error("PDF Parse error:", parseError);
            return NextResponse.json(
                { error: "Failed to parse PDF file. The file may be corrupted or encrypted." },
                { status: 400 }
            );
        }

        const cleanText = parsed.text ? parsed.text.trim().replace(/\s+/g, ' ') : "";

        if (cleanText.length < 50) {
            return NextResponse.json(
                { error: "Could not extract sufficient text from PDF. Please ensure it is a text-based PDF, not an image." },
                { status: 400 }
            );
        }

        // Run intelligence extraction
        const intelligence = await generateResumeIntelligence(cleanText);

        return NextResponse.json({
            success: true,
            intelligence,
            rawText: cleanText // Return raw text just in case frontend needs it for older compatibility
        });

    } catch (error: any) {
        console.error("Resume Intelligence API error:", error);
        return NextResponse.json(
            { error: error.message || "Resume intelligence generation failed" },
            { status: 500 }
        );
    }
}
