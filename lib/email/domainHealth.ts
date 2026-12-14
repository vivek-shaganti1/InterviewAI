import { promises as dns } from "node:dns";
import { EMAIL_FROM } from "./config";

/**
 * Checks the DNS records Resend needs before it will deliver mail from the
 * sending domain. The Resend API key in production is send-only, so it cannot
 * read the domain's verification status; DNS is the source of truth anyway,
 * and every record checked here is public.
 *
 * Records (Resend's standard setup):
 *   DKIM   TXT  resend._domainkey.<domain>   "p=MIGfMA0..."  (value from the Resend dashboard)
 *   SPF    MX   send.<domain>                feedback-smtp.<region>.amazonses.com
 *   SPF    TXT  send.<domain>                "v=spf1 include:amazonses.com ~all"
 *   DMARC  TXT  _dmarc.<domain>              "v=DMARC1; p=none;"   (recommended)
 */

export type RecordCheck = {
    key: "dkim" | "spf_mx" | "spf_txt" | "dmarc";
    label: string;
    type: "TXT" | "MX";
    host: string;
    expected: string;
    found: string[];
    ok: boolean;
    required: boolean;
};

export type DomainHealth = {
    domain: string;
    fromAddress: string;
    ready: boolean;
    checks: RecordCheck[];
    checkedAt: string;
};

export function sendingDomain(from: string = EMAIL_FROM): string {
    const match = from.match(/<([^>]+)>/);
    const address = (match ? match[1] : from).trim();
    return address.split("@")[1]?.toLowerCase() ?? "";
}

async function txt(host: string): Promise<string[]> {
    try {
        const rows = await dns.resolveTxt(host);
        return rows.map(parts => parts.join(""));
    } catch {
        return [];
    }
}

async function mx(host: string): Promise<string[]> {
    try {
        const rows = await dns.resolveMx(host);
        return rows.map(r => r.exchange.toLowerCase());
    } catch {
        return [];
    }
}

export async function checkEmailDomain(from: string = EMAIL_FROM): Promise<DomainHealth> {
    const domain = sendingDomain(from);
    const dkimHost = `resend._domainkey.${domain}`;
    const sendHost = `send.${domain}`;
    const dmarcHost = `_dmarc.${domain}`;

    const [dkim, sendMx, sendTxt, dmarc] = await Promise.all([
        txt(dkimHost),
        mx(sendHost),
        txt(sendHost),
        txt(dmarcHost),
    ]);

    const checks: RecordCheck[] = [
        {
            key: "dkim",
            label: "DKIM (signs your mail)",
            type: "TXT",
            host: dkimHost,
            expected: "p=… (copy the exact value from Resend → Domains)",
            found: dkim,
            ok: dkim.some(v => /(^|;)\s*p=/.test(v)),
            required: true,
        },
        {
            key: "spf_mx",
            label: "SPF return path (MX)",
            type: "MX",
            host: sendHost,
            expected: "feedback-smtp.<region>.amazonses.com (priority 10)",
            found: sendMx,
            ok: sendMx.some(v => v.includes("amazonses.com")),
            required: true,
        },
        {
            key: "spf_txt",
            label: "SPF (authorises Resend to send)",
            type: "TXT",
            host: sendHost,
            expected: "v=spf1 include:amazonses.com ~all",
            found: sendTxt,
            ok: sendTxt.some(v => v.startsWith("v=spf1") && v.includes("amazonses.com")),
            required: true,
        },
        {
            key: "dmarc",
            label: "DMARC (recommended by Gmail/Yahoo)",
            type: "TXT",
            host: dmarcHost,
            expected: "v=DMARC1; p=none;",
            found: dmarc,
            ok: dmarc.some(v => v.toUpperCase().startsWith("V=DMARC1")),
            required: false,
        },
    ];

    return {
        domain,
        fromAddress: from,
        ready: checks.filter(c => c.required).every(c => c.ok),
        checks,
        checkedAt: new Date().toISOString(),
    };
}
