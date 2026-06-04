export const DEMO_ACCOUNT_EMAIL = 'demo@test.com';
export const DEMO_ORG_ID = 'org-interviewai-demo';
export const DEMO_ORG_SLUG = 'interviewai-demo';

export function isDemoAccount(email?: string | null): boolean {
    return email === DEMO_ACCOUNT_EMAIL;
}

export function getDemoOrgId(): string {
    return DEMO_ORG_ID;
}
