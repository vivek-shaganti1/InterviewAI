// Names and paths for stored report files. Pure: no Supabase client, no env.

export const REPORT_BUCKET = "reports";

/** Lifetime of a report link. It is opened immediately, so it can be short. */
export const REPORT_LINK_SECONDS = 60;

/**
 * Bumped when the content of the PDF changes, so saved copies made by an older
 * version are rebuilt from the database instead of being served again.
 */
export const REPORT_FORMAT = 2;

export function reportObjectName(sessionId: string): string {
  return `${sessionId}.pdf`;
}

/**
 * Object path inside the reports bucket, from what saved_reports.report_path
 * holds: the path itself, or (older rows) a full storage URL.
 */
export function reportStoragePath(stored: string | null | undefined): string | null {
  let path = stored?.trim();
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) {
    let pathname: string;
    try {
      pathname = new URL(path).pathname;
    } catch {
      return null;
    }
    const match = /\/storage\/v1\/object\/(?:public\/|sign\/|authenticated\/)?reports\/(.+)$/.exec(pathname);
    if (!match) return null;
    try {
      path = decodeURIComponent(match[1]);
    } catch {
      return null;
    }
  }
  path = path.replace(/^\/+/, "");
  if (!path || path.split("/").some((part) => part === "" || part === "." || part === "..")) return null;
  return path;
}

/** Was this saved row produced by the current report format, after the interview finished? */
export function isCurrentReport(
  row: { metadata?: unknown; generatedAt: Date },
  completedAt: Date | null | undefined,
): boolean {
  if ((row.metadata as { format?: unknown } | null | undefined)?.format !== REPORT_FORMAT) return false;
  return !completedAt || row.generatedAt.getTime() >= completedAt.getTime();
}

/** Header value that is valid for any name: ASCII fallback plus the UTF-8 form. */
export function reportDisposition(candidateName: string, mode: "inline" | "attachment"): string {
  const full = `${candidateName.trim().replace(/[\s/\\]+/g, "_") || "Candidate"}_Report.pdf`;
  const ascii = full.normalize("NFKD").replace(/[^A-Za-z0-9._-]/g, "");
  const fallback = /^[._-]*Report\.pdf$/.test(ascii) ? "Candidate_Report.pdf" : ascii;
  const encoded = encodeURIComponent(full.toWellFormed?.() ?? full)
    .replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${mode}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}
