import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import { generateNextQuestion } from "../lib/orchestration/questionGraph";

async function run() {
    const roles = ["Java Full Stack Developer", "Python Developer", "Frontend Engineer", "Backend Engineer", "AI Engineer"];
    
    for (const role of roles) {
        console.log(`\n\n=== Generating for ${role} ===`);
        const session = { id: "test-session", history: [] };
        const blueprint = { jobDescription: `We are looking for a ${role}`, roleClassification: role };
        const roomConfig = { questionCount: 5, enableCodingRound: false };
        
        try {
            const nextQ = await generateNextQuestion(session as any, blueprint as any, roomConfig);
            console.log(`[Result] Question: ${nextQ.question_text}`);
        } catch (err: any) {
            console.error(`[Error] ${err.message}`);
        }
    }
    process.exit(0);
}
run();
