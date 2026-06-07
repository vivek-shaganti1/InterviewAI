import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";

// Load environment variables from .env.local
const env = {} as any;
try {
    const envPath = path.resolve(process.cwd(), ".env.local");
    if (fs.existsSync(envPath)) {
        const envContent = fs.readFileSync(envPath, "utf-8");
        for (const line of envContent.split("\n")) {
            const trimmed = line.trim();
            if (trimmed && !trimmed.startsWith("#")) {
                const [rawKey, ...values] = trimmed.split("=");
                const key = rawKey.trim();
                let val = values.join("=").trim();
                if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                    val = val.substring(1, val.length - 1);
                }
                env[key] = val;
            }
        }
    }
} catch (e) {
    console.error(e);
}

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
    console.error("Missing credentials in .env.local");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function runCheck() {
    console.log("=== CHECKING AUTH USERS VIA SUPABASE CLIENT ===");
    const { data: authUsers, error: authError } = await supabase.auth.admin.listUsers();
    if (authError) {
        console.error("Auth list error:", authError);
    } else {
        console.log("Auth Users:", authUsers.users.map(u => ({ id: u.id, email: u.email, confirmed: u.email_confirmed_at })));
    }

    console.log("\n=== CHECKING PUBLIC.USERS TABLE ===");
    const { data: publicUsers, error: publicError } = await supabase.from("users").select("*").limit(5);
    if (publicError) {
        console.error("Public users error:", publicError);
    } else {
        console.log("Public Users in database:", publicUsers);
    }
}

runCheck().catch(console.error);
