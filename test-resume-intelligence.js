const http = require('http');

async function testResumeIntelligence() {
    const rawResumeText = `
Alexander Chen
Senior Software Engineer
San Francisco, CA

EXPERIENCE
Acme Corp | Lead Developer | 2021 - Present
- Architected a highly scalable micro-frontend application using React, Webpack Module Federation, and Next.js.
- Deployed global GraphQL API using Apollo Server, reducing payload sizes by 60%.
- Mentored a team of 5 engineers and implemented CI/CD pipelines using GitHub Actions.

Stark Industries | Backend Engineer | 2018 - 2021
- Built Python Django microservices for real-time sensor processing.
- Optimized PostgreSQL queries leading to a 40% reduction in API latency.
- Managed infrastructure on AWS using Terraform.

EDUCATION
University of California, Berkeley
B.S. in Computer Science | 2018

SKILLS
React, Next.js, Node.js, GraphQL, PostgreSQL, AWS, Terraform, Python, Django, TypeScript
    `;

    console.log("=== RUNNING RESUME INTELLIGENCE ENGINE ===");
    const res = await fetch("http://localhost:3000/api/resume-intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: rawResumeText })
    });
    const data = await res.json();
    console.log(JSON.stringify(data, null, 2));
}

testResumeIntelligence().catch(console.error);
