import { NextResponse } from "next/server";
import { ReportData } from "@/lib/reporting/schemas/report.schema";
import { compileReportPdf } from "@/lib/reporting/services/compile-report";

export const maxDuration = 120; // Allow 120 seconds for LaTeX compilation (pgfplots takes ~70s)

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const download = searchParams.get('download') === 'true';
  const reportId = searchParams.get('reportId') || "REP-25-5F18-A73B";

  // Generate dummy report data for demonstration
  const mockData: ReportData = {
    reportId: reportId,
    generatedOn: new Date().toLocaleString(),
    overallScore: 86,
    overallLabel: "EXCELLENT",
    overallExplanation: "Demonstrates strong technical acumen, analytical thinking and problem solving capabilities.",
    candidate: {
      name: "Nathanial Dough",
      role: "Software Engineer",
      email: "nathanial.dough@gmail.com",
      phone: "+1 (614) 555-0198",
      location: "Dublin, Ohio, USA",
      globalRank: 142,
      percentile: 7,
      summary: "Strong problem solving abilities with excellent coding skills and system design thinking. Good communication and analytical mindset with areas to improve in confidence consistency under pressure.",
    },
    interview: {
      id: "INT-25-5F18-A73B",
      type: "Technical + Behavioral",
      mode: "Live AI Interview",
      date: "May 18, 2025",
      durationMins: 62,
      totalQuestions: 12,
      codingQuestions: 5,
      systemDesignQuestions: 2,
      behavioralQuestions: 5,
      correctSolutions: 10,
      completionRate: 100,
    },
    evaluation: {
      codingProficiency: 88,
      problemSolving: 85,
      systemDesign: 87,
      communication: 80,
      confidenceStability: 78,
      authenticityScore: 92,
    },
    telemetry: {
      attentionStability: 92,
      eyeContact: 90,
      speechClarity: 85,
      typingConsistency: 88,
      environmentalStability: 95,
      overallIntegrity: 92,
      suspiciousVerdict: "LOW RISK",
      suspiciousExplanation: "No major suspicious activities detected during the interview.",
      flags: {
        tabSwitching: false,
        copyPaste: false,
        voiceManipulation: false,
        multipleFaces: false,
        aiToolUsage: false,
      },
    },
    recommendation: {
      decision: "Strongly Recommended",
      explanation: "Nathanial demonstrates excellent technical capabilities with strong problem solving skills and good communication. Recommended to move forward to the next round.",
      fitForRole: "High",
      hiringPriority: 5,
      strengths: [
        "Strong grasp of Data Structures & Algorithms",
        "Excellent at breaking down complex problems",
        "Good understanding of backend concepts",
        "Well structured code with good readability",
        "Logical approach to system design",
      ],
      improvements: [
        "Confidence drops in edge case scenarios",
        "Could improve explanation while coding",
        "Take more time before jumping to solution",
        "Enhance behavioral storytelling",
        "Improve scalability discussion in HLD",
      ],
    },
    scoreOverTime: [75, 88, 73, 74, 89],
    confidenceTrend: [65, 63, 74, 68, 75, 84, 88],
    questionTypePerformance: {
      coding: 90,
      dsa: 85,
      systemDesign: 80,
      behavioral: 75,
    },
  };

  try {
    const pdfBuffer = await compileReportPdf(mockData);
    
    // Asynchronously save to the Database Abstraction Layer (mocked persistence)
    const { reportRepository } = await import('@/lib/db/repositories/reportRepository');
    try {
      await reportRepository.saveReport({
        candidateId: "1234-abcd", // Mock UUID
        organizationId: "org-1234", // Mock UUID
        sessionId: mockData.interview.id,
        pdfBuffer: "base64-buffer-omitted-for-mock",
        metadata: { score: mockData.overallScore, candidate: mockData.candidate.name }
      });
    } catch (e) {
      console.warn("Failed to persist report to DB", e);
    }

    const filename = `${mockData.candidate.name.replace(/\\s+/g, "_")}_Report.pdf`;
    const disposition = download ? `attachment; filename="${filename}"` : `inline; filename="${filename}"`;
    
    return new NextResponse(pdfBuffer as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": disposition,
      },
    });
  } catch (error: any) {
    console.error("Falling back to raw LaTeX due to compilation error:", error.message);
    const { generateLatexString } = await import("@/lib/reporting/generators/latex-generator");
    const latexStr = generateLatexString(mockData);
    
    const fallbackHtml = `
      <html>
        <head>
          <title>LaTeX Compilation Failed</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 2rem; background: #090E18; color: #F8FAFC; }
            h1 { color: #00FF87; }
            .warning { background: rgba(255, 60, 60, 0.1); border: 1px solid rgba(255, 60, 60, 0.3); padding: 1rem; border-radius: 8px; margin-bottom: 2rem; color: #ff8a8a; }
            pre { background: #1A2130; padding: 1.5rem; border-radius: 8px; overflow-x: auto; font-size: 13px; color: #A0B2C6; border: 1px solid #2A364A; }
          </style>
        </head>
        <body>
          <h1>LaTeX Engine Fallback</h1>
          <div class="warning">
            <strong>Compilation Error:</strong> ${error.message}
            <br/><br/>
            Your local machine does not have <code>xelatex</code> installed, and the free public compilation API failed or timed out.
            <br/>To compile this into a beautiful PDF locally, please install MacTeX (<code>brew install --cask mactex-no-gui</code>).
          </div>
          <h2>Generated LaTeX Source</h2>
          <p>The dynamic injection engine successfully created the following LaTeX code. You can copy-paste this into Overleaf or compile it locally:</p>
          <pre><code>${latexStr.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</code></pre>
        </body>
      </html>
    `;

    return new NextResponse(fallbackHtml, {
      status: 200,
      headers: {
        "Content-Type": "text/html",
      },
    });
  }
}
