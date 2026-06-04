export function validateEmailEnv(): { hasKey: boolean; apiKey?: string } {
    const apiKey = process.env.RESEND_API_KEY;
    
    if (!apiKey || apiKey.trim() === '') {
        console.warn("\n=======================================================");
        console.warn("⚠️  WARNING: RESEND_API_KEY is not defined.");
        console.warn("📧  EmailService is running in MOCK mode.");
        console.warn("📝  Emails will be logged to the console but NOT sent.");
        console.warn("=======================================================\n");
        return { hasKey: false };
    }

    return { hasKey: true, apiKey };
}
