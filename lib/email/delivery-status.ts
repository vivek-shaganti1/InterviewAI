/**
 * Canonical `email_logs.delivery_status` vocabulary.
 *
 * Two writers produce these values:
 *  - `lib/email/resend.ts` writes 'pending' then 'sent' (accepted by Resend) or
 *    'failed' (never dispatched).
 *  - `app/api/webhooks/resend/route.ts` advances the row as Resend reports
 *    'delivered', 'opened', 'clicked', 'bounced' or 'complained'.
 *
 * Readers previously hard-coded `=== 'delivered'`, which counted zero for every
 * successfully sent email (a delivered mail that was then opened is stored as
 * 'opened', and a mail with no webhook configured never leaves 'sent'). Use the
 * classifiers below instead of comparing raw strings.
 */
export const EMAIL_DELIVERY_STATUSES = [
    'pending',
    'sent',
    'delivered',
    'opened',
    'clicked',
    'bounced',
    'complained',
    'failed',
] as const;

export type EmailDeliveryStatus = typeof EMAIL_DELIVERY_STATUSES[number];

/** Statuses that mean the provider accepted the message and it is on its way or landed. */
const SUCCESSFUL: ReadonlySet<string> = new Set(['sent', 'delivered', 'opened', 'clicked']);

/** Statuses that mean the message provably reached the recipient's mailbox. */
const CONFIRMED_DELIVERED: ReadonlySet<string> = new Set(['delivered', 'opened', 'clicked']);

/** Statuses that mean the message will never arrive. */
const FAILED: ReadonlySet<string> = new Set(['failed', 'bounced', 'complained']);

export function isSuccessfulDelivery(status: string | null | undefined): boolean {
    return !!status && SUCCESSFUL.has(status);
}

export function isConfirmedDelivered(status: string | null | undefined): boolean {
    return !!status && CONFIRMED_DELIVERED.has(status);
}

export function isFailedDelivery(status: string | null | undefined): boolean {
    return !!status && FAILED.has(status);
}

export function isPendingDelivery(status: string | null | undefined): boolean {
    return status === 'pending';
}

/** Human-readable label for a raw status value. */
export function deliveryStatusLabel(status: string | null | undefined): string {
    if (!status) return 'unknown';
    return status;
}
