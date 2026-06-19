import { ReportData } from "../schemas/report.schema";
import { generateLatexString } from "../generators/latex-generator";
import fs from "fs";
import path from "path";
import os from "os";
import { execSync } from "child_process";
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, organizations } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

async function fetchChartImage(config: any): Promise<Buffer> {
  const url = `https://quickchart.io/chart?c=${encodeURIComponent(JSON.stringify(config))}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  } catch (err) {
    console.warn("[QuickChart Warning] Failed to fetch chart, using transparent fallback:", err);
    // 1x1 transparent PNG fallback
    return Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
  }
}

function getScoreOverTimeConfig(scores: number[]) {
  const data = scores.length >= 5 ? scores.slice(0, 5) : [...scores, ...Array(5 - scores.length).fill(scores[scores.length - 1] || 75)].slice(0, 5);
  return {
    type: "line",
    data: {
      labels: ["0 min", "15 min", "30 min", "45 min", "60 min"],
      datasets: [{
        data: data,
        borderColor: "#00C875",
        backgroundColor: "rgba(0, 200, 117, 0.08)",
        borderWidth: 3,
        pointBackgroundColor: "#00C875",
        pointBorderColor: "#ffffff",
        pointBorderWidth: 1.5,
        pointRadius: 4,
        fill: true,
        lineTension: 0.3
      }]
    },
    options: {
      legend: { display: false },
      scales: {
        yAxes: [{
          ticks: { min: 0, max: 100, fontColor: "#515d6c", fontSize: 10 },
          gridLines: { color: "rgba(241, 245, 249, 0.6)" }
        }],
        xAxes: [{
          ticks: { fontColor: "#515d6c", fontSize: 10 },
          gridLines: { display: false }
        }]
      }
    }
  };
}

function getConfidenceTrendConfig(trend: number[]) {
  const data = trend.length >= 5 ? trend.slice(0, 5) : [...trend, ...Array(5 - trend.length).fill(trend[trend.length - 1] || 80)].slice(0, 5);
  return {
    type: "line",
    data: {
      labels: ["0 min", "15 min", "30 min", "45 min", "60 min"],
      datasets: [{
        data: data,
        borderColor: "#00C875",
        backgroundColor: "rgba(0, 200, 117, 0.08)",
        borderWidth: 3,
        pointBackgroundColor: "#00C875",
        pointBorderColor: "#ffffff",
        pointBorderWidth: 1.5,
        pointRadius: 4,
        fill: true,
        lineTension: 0.3
      }]
    },
    options: {
      legend: { display: false },
      scales: {
        yAxes: [{
          ticks: { min: 0, max: 100, fontColor: "#515d6c", fontSize: 10 },
          gridLines: { color: "rgba(241, 245, 249, 0.6)" }
        }],
        xAxes: [{
          ticks: { fontColor: "#515d6c", fontSize: 10 },
          gridLines: { display: false }
        }]
      }
    }
  };
}

function getSkillDistributionConfig(evalData: {
  codingProficiency: number;
  problemSolving: number;
  systemDesign: number;
  communication: number;
  confidenceStability: number;
  authenticityScore: number;
}) {
  return {
    type: "radar",
    data: {
      labels: ["Coding", "Analytical", "Behavioral", "Communication", "System Design", "DSA"],
      datasets: [{
        data: [
          evalData.codingProficiency,
          evalData.problemSolving,
          evalData.authenticityScore,
          evalData.communication,
          evalData.systemDesign,
          Math.round((evalData.codingProficiency + evalData.problemSolving) / 2)
        ],
        borderColor: "#00C875",
        backgroundColor: "rgba(0, 200, 117, 0.15)",
        borderWidth: 2,
        pointBackgroundColor: "#00C875",
        pointRadius: 3
      }]
    },
    options: {
      legend: { display: false },
      scale: {
        ticks: { min: 0, max: 100, display: false },
        gridLines: { color: "rgba(241, 245, 249, 0.8)" },
        angleLines: { color: "rgba(241, 245, 249, 0.8)" },
        pointLabels: { fontSize: 8, fontColor: "#515d6c" }
      }
    }
  };
}

function getQuestionTypePerformanceConfig(perf: {
  coding: number;
  dsa: number;
  systemDesign: number;
  behavioral: number;
}) {
  return {
    type: "doughnut",
    data: {
      labels: ["Coding", "DSA", "Sys Design", "Behavioral"],
      datasets: [{
        data: [perf.coding, perf.dsa, perf.systemDesign, perf.behavioral],
        backgroundColor: ["#00C875", "#00FF87", "#005A34", "#86FFC2"],
        borderWidth: 1,
        borderColor: "#ffffff"
      }]
    },
    options: {
      legend: {
        position: "right",
        labels: {
          boxWidth: 8,
          fontSize: 8,
          fontColor: "#0B0F19",
          padding: 6
        }
      },
      cutoutPercentage: 60
    }
  };
}

export async function compileReportPdf(data: ReportData): Promise<Buffer> {
  // Query organization name asynchronously from the database
  let companyName = "Launch Validate Corp";
  try {
    if (db) {
      const sessions = await db.select().from(interviewSessions).where(eq(interviewSessions.id, data.reportId)).limit(1);
      if (sessions.length > 0) {
        const orgs = await db.select().from(organizations).where(eq(organizations.id, sessions[0].organizationId)).limit(1);
        if (orgs.length > 0) {
          companyName = orgs[0].name;
        }
      }
    }
  } catch (dbErr) {
    console.warn("[Compile PDF Warning] Failed to query organization name, falling back to default:", dbErr);
  }

  const latexStr = generateLatexString(data, companyName);

  // 1. Generate chart buffers concurrently
  const [
    scoreTrendBuf,
    skillDistBuf,
    confidenceTrendBuf,
    questionBreakdownBuf
  ] = await Promise.all([
    fetchChartImage(getScoreOverTimeConfig(data.scoreOverTime)),
    fetchChartImage(getSkillDistributionConfig(data.evaluation)),
    fetchChartImage(getConfidenceTrendConfig(data.confidenceTrend)),
    fetchChartImage(getQuestionTypePerformanceConfig(data.questionTypePerformance))
  ]);

  // 2. Create a temporary folder structure to bundle tar file
  const id = Math.random().toString(36).substring(7);
  const tempDir = path.join(os.tmpdir(), `report-${id}`);
  fs.mkdirSync(tempDir, { recursive: true });

  const tarFile = path.join(os.tmpdir(), `report-${id}.tar`);

  try {
    // Write report.tex and image assets
    fs.writeFileSync(path.join(tempDir, "report.tex"), latexStr);
    fs.writeFileSync(path.join(tempDir, "score_trend.png"), scoreTrendBuf);
    fs.writeFileSync(path.join(tempDir, "skill_distribution.png"), skillDistBuf);
    fs.writeFileSync(path.join(tempDir, "confidence_trend.png"), confidenceTrendBuf);
    fs.writeFileSync(path.join(tempDir, "question_breakdown.png"), questionBreakdownBuf);

    // 3. Compress using system tar utility
    execSync(`tar -cf "${tarFile}" -C "${tempDir}" .`);
    const tarBuffer = fs.readFileSync(tarFile);

    console.log(`Compiling tarball PDF via latexonline.cc (POST)... [${tarBuffer.length} bytes]`);
    const compileUrl = `https://latexonline.cc/data?target=report.tex&command=pdflatex`;

    const formData = new FormData();
    const blob = new Blob([tarBuffer], { type: "application/x-tar" });
    formData.append("file", blob, "report.tar");

    const response = await fetch(compileUrl, {
      method: "POST",
      body: formData,
      signal: AbortSignal.timeout(90000) // 90s timeout to allow slow public compilation to complete
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("LaTeX Tarball Compilation Error:", errorText);
      throw new Error(`Compilation failed: ${response.statusText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (err) {
    console.error("Failed to compile PDF. Fallback: Returning raw LaTeX.", err);
    const customError = new Error(err instanceof Error ? err.message : String(err));
    (customError as any).rawLatex = latexStr;
    throw customError;
  } finally {
    // 4. Clean up temp files
    try {
      if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
      }
      if (fs.existsSync(tarFile)) {
        fs.unlinkSync(tarFile);
      }
    } catch (cleanupErr) {
      console.error("[Cleanup Warning] Failed to clean up temp PDF compilation files:", cleanupErr);
    }
  }
}
