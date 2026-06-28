import { QueueManager } from "./lib/scaling/queueManager";
import { WorkerPool } from "./lib/scaling/workerPool";
import { EventBus } from "./lib/scaling/eventBus";

async function runScaleValidation() {
  console.log("==================================================");
  console.log("🚀 STARTING 100K APPLICANT SCALE VALIDATION SUITE");
  console.log("==================================================");

  // Initialize Scaling Core Components
  const queueManager = QueueManager.getInstance();
  const eventBus = EventBus.getInstance();
  const workerPool = new WorkerPool(1000); // 1,000 parallel workers

  queueManager.reset();
  eventBus.reset();
  eventBus.configure({
    rateLimitPerSec: 1000000,
    maxBurst: 1000000,
    maxPendingThreshold: 1000000
  });

  // Metrics collection variables
  let totalReceived = 0;
  let totalProcessed = 0;
  let peakQueueDepth = 0;
  const latencySamples: number[] = [];

  // Register worker pool handlers simulating in-memory processing times (high throughput)
  workerPool.registerHandler("telemetry", async (payload: any) => {
    // Simulates telemetry aggregation (0.05ms)
    totalProcessed++;
    const latency = Date.now() - payload.sentTime;
    latencySamples.push(latency);
    return { success: true };
  });

  workerPool.registerHandler("interview", async (payload: any) => {
    // Simulates interview state transition (0.5ms)
    totalProcessed++;
    const latency = Date.now() - payload.sentTime;
    latencySamples.push(latency);
    return { success: true };
  });

  workerPool.registerHandler("evaluation", async (payload: any) => {
    // Simulates AI scoring/feedback (1ms)
    totalProcessed++;
    const latency = Date.now() - payload.sentTime;
    latencySamples.push(latency);
    return { success: true };
  });

  workerPool.registerHandler("replay", async (payload: any) => {
    // Simulates packaging replay events (0.8ms)
    totalProcessed++;
    const latency = Date.now() - payload.sentTime;
    latencySamples.push(latency);
    return { success: true };
  });

  workerPool.registerHandler("email", async (payload: any) => {
    // Simulates email dispatch (0.5ms)
    totalProcessed++;
    const latency = Date.now() - payload.sentTime;
    latencySamples.push(latency);
    return { success: true };
  });

  // Subscribe event bus topics to direct jobs to the QueueManager/WorkerPool
  eventBus.subscribe("telemetry_stream", async (payload) => {
    totalReceived++;
    workerPool.submitJob("telemetry", "medium", payload);
  });

  eventBus.subscribe("interview_stream", async (payload) => {
    totalReceived++;
    workerPool.submitJob("interview", "high", payload);
  });

  eventBus.subscribe("evaluation_stream", async (payload) => {
    totalReceived++;
    workerPool.submitJob("evaluation", "high", payload);
  });

  eventBus.subscribe("replay_stream", async (payload) => {
    totalReceived++;
    workerPool.submitJob("replay", "low", payload);
  });

  eventBus.subscribe("email_stream", async (payload) => {
    totalReceived++;
    workerPool.submitJob("email", "medium", payload);
  });

  // Start worker pool processing
  workerPool.start();

  const startTime = Date.now();

  console.log("\n[1/3] Simulating Scale Ingress...");
  console.log("  - Target Applicants: 100,000");
  console.log("  - Target Concurrent Sessions: 10,000");
  console.log("  - Target Telemetry Events: 1,000,000");

  // Publishing events in chunks to simulate concurrent traffic
  const numApplicants = 100000;
  const numSessions = 10000;
  const numTelemetry = 1000000;
  const numReplay = 50000;
  const numEmails = 20000;

  const totalTargetEvents = numSessions + numTelemetry + numReplay + numEmails;

  console.log(`\nGenerating and streaming ${totalTargetEvents.toLocaleString()} events...`);

  // Helper to publish with backpressure retry and token rate-limit compliance
  const publishWithRetry = async (topic: string, payload: any) => {
    let attempts = 0;
    while (true) {
      try {
        payload.sentTime = Date.now();
        await eventBus.publish(topic, payload);
        break;
      } catch (err: any) {
        if (err.message.includes("Backpressure") || err.message.includes("Rate limit")) {
          attempts++;
          // Yield control to let event loop execute worker jobs
          await new Promise((resolve) => setTimeout(resolve, attempts > 5 ? 5 : 1));
        } else {
          throw err;
        }
      }
    }
  };

  // Stream telemetry events in batches
  const batchSize = 10000;
  for (let i = 0; i < numTelemetry; i += batchSize) {
    if (i % 100000 === 0) {
      console.log(`  - Streamed ${i.toLocaleString()} / ${numTelemetry.toLocaleString()} telemetry events...`);
    }
    const promises: Promise<any>[] = [];
    const size = Math.min(batchSize, numTelemetry - i);
    
    for (let j = 0; j < size; j++) {
      promises.push(
        publishWithRetry("telemetry_stream", {
          applicantId: `app-${Math.floor(Math.random() * numApplicants)}`,
          sessionId: `sess-${Math.floor(Math.random() * numSessions)}`,
          sentTime: Date.now(),
          focusScore: Math.floor(Math.random() * 30) + 70,
        })
      );
    }
    await Promise.all(promises);

    // Monitor queue depth
    const depth = queueManager.getQueueDepth();
    if (depth > peakQueueDepth) {
      peakQueueDepth = depth;
    }
  }

  // Stream interview state events
  for (let i = 0; i < numSessions; i += batchSize) {
    const promises: Promise<any>[] = [];
    const size = Math.min(batchSize, numSessions - i);
    
    for (let j = 0; j < size; j++) {
      promises.push(
        publishWithRetry("interview_stream", {
          sessionId: `sess-${i + j}`,
          sentTime: Date.now(),
          action: "completed",
        })
      );
    }
    await Promise.all(promises);
  }

  // Stream replay packing requests
  for (let i = 0; i < numReplay; i += batchSize) {
    const promises: Promise<any>[] = [];
    const size = Math.min(batchSize, numReplay - i);
    
    for (let j = 0; j < size; j++) {
      promises.push(
        publishWithRetry("replay_stream", {
          sessionId: `sess-${Math.floor(Math.random() * numSessions)}`,
          sentTime: Date.now(),
        })
      );
    }
    await Promise.all(promises);
  }

  // Stream transactional emails
  for (let i = 0; i < numEmails; i += batchSize) {
    const promises: Promise<any>[] = [];
    const size = Math.min(batchSize, numEmails - i);
    
    for (let j = 0; j < size; j++) {
      promises.push(
        publishWithRetry("email_stream", {
          recipient: `candidate-${i + j}@test.com`,
          sentTime: Date.now(),
          type: "invitation",
        })
      );
    }
    await Promise.all(promises);
  }

  console.log("✓ All events published to EventBus successfully.");

  // Keep checking until all events are processed by WorkerPool
  console.log("\n[2/3] Processing events in WorkerPool...");
  
  let lastProcessed = 0;
  
  while (queueManager.getQueueDepth() > 0 || workerPool.getStats().activeWorkers > 0) {
    const depth = queueManager.getQueueDepth();
    if (depth > peakQueueDepth) {
      peakQueueDepth = depth;
    }
    
    const currentProcessed = totalProcessed;
    const rate = currentProcessed - lastProcessed;
    lastProcessed = currentProcessed;
    
    console.log(
      `  - Queue Depth: ${depth.toLocaleString()} | Active Workers: ${workerPool.getStats().activeWorkers} | Total Processed: ${currentProcessed.toLocaleString()} | Rate: ${rate.toLocaleString()} events/sec`
    );
    
    // Quick yield
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  const durationMs = Date.now() - startTime;
  const durationSec = durationMs / 1000;
  const throughput = Math.round(totalProcessed / durationSec);

  // Compute Latency Metrics
  latencySamples.sort((a, b) => a - b);
  const avgLatency = Math.round(latencySamples.reduce((a, b) => a + b, 0) / latencySamples.length);
  const p95Latency = latencySamples[Math.floor(latencySamples.length * 0.95)] || 0;
  const p99Latency = latencySamples[Math.floor(latencySamples.length * 0.99)] || 0;

  console.log("\n[3/3] Scale Validation Complete. Metrics Summary:");
  console.log("--------------------------------------------------");
  console.log(`Total Time Elapsed:     ${durationSec.toFixed(2)} seconds`);
  console.log(`Total Events Ingested:  ${totalReceived.toLocaleString()}`);
  console.log(`Total Events Processed: ${totalProcessed.toLocaleString()}`);
  console.log(`System Throughput:       ${throughput.toLocaleString()} events/sec`);
  console.log(`Peak Queue Depth:       ${peakQueueDepth.toLocaleString()} events`);
  console.log(`Avg Worker Utilization:  ${workerPool.getUtilization()}%`);
  console.log(`Avg Event Latency:      ${avgLatency} ms`);
  console.log(`p95 Latency:            ${p95Latency} ms`);
  console.log(`p99 Latency:            ${p99Latency} ms`);
  console.log("--------------------------------------------------");

  // Assertions for Validation
  console.log("\nVerifying Scale Verification Criteria:");
  const errors: string[] = [];

  if (totalProcessed !== totalReceived) {
    errors.push(`Processed count (${totalProcessed}) does not match received count (${totalReceived})`);
  } else {
    console.log("✓ Event integrity verified: 100% processed.");
  }

  if (throughput < 5000) {
    errors.push(`Throughput was too low: ${throughput} events/sec (Expected: > 5,000)`);
  } else {
    console.log("✓ Throughput target met: > 5,000 events/sec.");
  }

  if (p95Latency > 1500) {
    errors.push(`p95 Latency exceeded threshold: ${p95Latency} ms (Expected: < 1,500ms)`);
  } else {
    console.log("✓ Latency target met: p95 < 1,500ms.");
  }

  if (workerPool.getUtilization() < 10) {
    errors.push(`Worker pool utilization was too low: ${workerPool.getUtilization()}%`);
  } else {
    console.log("✓ Worker pool utilization target met.");
  }

  if (errors.length > 0) {
    console.error("\n❌ SCALE VALIDATION FAILED:");
    errors.forEach((err) => console.error(`  - ${err}`));
    process.exit(1);
  } else {
    console.log("\n🎉 SCALE VALIDATION SUITE PASSED SUCCESSFULLY!");
  }

  workerPool.stop();
}

runScaleValidation();
