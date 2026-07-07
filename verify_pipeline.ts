import { generateNextQuestion } from "./lib/orchestration/questionGraph";
import { InterviewState } from "./lib/orchestration/types";

async function verify() {
    const roles = [
        "Data Analyst",
        "Java Full Stack",
        "Python Backend",
        "AI Engineer",
        "Frontend React"
    ];

    const resumeData = {
        projects: ["Built a big data pipeline", "Refactored legacy monolith to microservices"],
        skills: ["SQL", "Java", "Python", "React", "PyTorch"]
    };

    const session = {
        id: "mock-session-123",
        state: InterviewState.TECHNICAL,
        question_count: 3,
        time_elapsed_seconds: 500,
        candidate_performance_score: 80,
        history: [
            { question: "Tell me about yourself.", answer: "I am a dev." },
            { question: "Explain dependency injection.", answer: "It allows loose coupling." }
        ]
    };

    const blueprint = {
        role_classification: "Software Engineer",
        skills_required: ["SQL", "Java", "Python"],
        coding_questions: []
    };

    for (const role of roles) {
        console.log(`\n========================================`);
        console.log(`Testing Pipeline for Role: ${role}`);
        
        const roomConfig = {
            role,
            jobDescription: `Looking for a strong ${role} who knows cloud architectures and can optimize complex workflows.`
        };

        try {
            const nextQ = await generateNextQuestion(session, blueprint, roomConfig, resumeData, roomConfig.jobDescription, []);
            console.log("SUCCESS! Generated Question:");
            console.log(nextQ.question_text);
            
            if (nextQ.question_text.length < 15) {
                console.log("❌ Failed: Question too short or generic.");
            } else {
                console.log("✅ Passed");
            }
        } catch (e) {
            console.log(`❌ Failed: ${e}`);
        }
    }
}

verify().catch(console.error);
