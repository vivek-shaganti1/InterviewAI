import { NextResponse } from "next/server";

export async function GET() {
  // Temporary mock data for enterprise reports API
  // This will eventually be connected to the Database Abstraction Layer
  const MOCK_REPORTS = [
    { id: "REP-25-5F18-A73B", candidate: "Nathanial Dough", role: "Software Engineer", score: 86, date: "May 18, 2025", status: "Ready" },
    { id: "REP-25-8A19-B42C", candidate: "Sarah Jenkins", role: "Backend Developer", score: 42, date: "May 19, 2025", status: "Flagged" },
    { id: "REP-25-9C20-D51E", candidate: "David Kim", role: "Fullstack Engineer", score: 72, date: "May 20, 2025", status: "Ready" },
  ];

  return NextResponse.json({
    success: true,
    data: MOCK_REPORTS
  });
}
