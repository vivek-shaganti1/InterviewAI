import { sendEmail } from "./lib/email/resend";

async function test() {
  const result = await sendEmail({
    to: "shagantivivekgoud@gmail.com",
    subject: "Production Test Email",
    html: "<p>This is a test from the newly centralized email config.</p>",
    type: "notification"
  });
  console.log("Result:", result);
}
test();
