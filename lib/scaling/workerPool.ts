import { QueueManager, QueueEvent, QueueEventType } from "./queueManager";

export type WorkerJobHandler = (payload: any) => Promise<any>;

export class WorkerPool {
  private queueManager: QueueManager;
  private maxConcurrency: number;
  private activeWorkers = 0;
  private running = false;

  // Custom handlers registered for each event type
  private handlers: Record<QueueEventType, WorkerJobHandler | null> = {
    interview: null,
    telemetry: null,
    evaluation: null,
    replay: null,
    email: null
  };

  // Metrics tracking
  private totalJobsProcessed = 0;
  private totalJobsFailed = 0;
  private activeTimeStart = 0;
  private totalActiveTimeMs = 0;
  private poolStartTime = 0;

  constructor(maxConcurrency = 50) {
    this.queueManager = QueueManager.getInstance();
    this.maxConcurrency = maxConcurrency;
    this.poolStartTime = Date.now();
  }

  /**
   * Register a custom handler for a specific event type.
   */
  public registerHandler(type: QueueEventType, handler: WorkerJobHandler): void {
    this.handlers[type] = handler;
  }

  /**
   * Starts the worker pool loop.
   */
  public start(): void {
    if (this.running) return;
    this.running = true;
    this.poolStartTime = Date.now();
    this.activeTimeStart = 0;
    this.totalActiveTimeMs = 0;
    
    // Spawn initial worker slots
    this.triggerWorkers();
  }

  /**
   * Stops the worker pool loop.
   */
  public stop(): void {
    this.running = false;
  }

  /**
   * Submits a job directly to the queue and triggers workers.
   */
  public submitJob(
    type: QueueEventType,
    priority: 'high' | 'medium' | 'low',
    payload: any,
    maxRetries = 3
  ): void {
    this.queueManager.enqueue({
      id: Math.random().toString(36).substring(2, 15),
      type,
      priority,
      payload,
      maxRetries
    });
    this.triggerWorkers();
  }

  /**
   * Tries to spawn workers up to the concurrency limit.
   */
  private triggerWorkers(): void {
    if (!this.running) return;

    while (this.activeWorkers < this.maxConcurrency) {
      // Find a queue that has events and has a registered handler
      let eventToProcess: QueueEvent | null = null;
      let selectedType: QueueEventType | null = null;

      // Check event queues in order of general priority: evaluation, interview, email, telemetry, replay
      const checkOrder: QueueEventType[] = ['evaluation', 'interview', 'email', 'telemetry', 'replay'];
      
      for (const type of checkOrder) {
        if (this.handlers[type] && this.queueManager.getQueueDepth(type) > 0) {
          eventToProcess = this.queueManager.dequeue(type);
          if (eventToProcess) {
            selectedType = type;
            break;
          }
        }
      }

      if (!eventToProcess) {
        // No ready events in any queue
        break;
      }

      // Run worker execution
      this.runWorker(eventToProcess);
    }
  }

  /**
   * Executes a single worker job asynchronously.
   */
  private async runWorker(event: QueueEvent): Promise<void> {
    this.activeWorkers++;
    if (this.activeWorkers === 1) {
      // Start of active interval
      this.activeTimeStart = Date.now();
    }

    const handler = this.handlers[event.type];
    if (!handler) {
      this.activeWorkers--;
      this.queueManager.handleFailure(event, `No handler registered for event type: ${event.type}`);
      this.triggerWorkers();
      return;
    }

    try {
      await handler(event.payload);
      this.totalJobsProcessed++;
    } catch (err: any) {
      this.totalJobsFailed++;
      this.queueManager.handleFailure(event, err.message || String(err));
    } finally {
      this.activeWorkers--;
      
      if (this.activeWorkers === 0 && this.activeTimeStart > 0) {
        // End of active interval
        this.totalActiveTimeMs += (Date.now() - this.activeTimeStart);
        this.activeTimeStart = 0;
      }

      // Re-trigger loop to check for next jobs
      this.triggerWorkers();
    }
  }

  /**
   * Computes worker pool utilization percentage.
   */
  public getUtilization(): number {
    const totalDuration = Date.now() - this.poolStartTime;
    if (totalDuration === 0) return 0;
    
    // Add current active duration if currently active
    let activeTime = this.totalActiveTimeMs;
    if (this.activeWorkers > 0 && this.activeTimeStart > 0) {
      activeTime += (Date.now() - this.activeTimeStart);
    }

    // Return percentage (normalized concurrency weight)
    const rawUtil = (activeTime / totalDuration) * 100;
    return Math.min(100, Math.round(rawUtil * 10) / 10);
  }

  /**
   * Returns current pool stats.
   */
  public getStats() {
    return {
      activeWorkers: this.activeWorkers,
      maxConcurrency: this.maxConcurrency,
      totalJobsProcessed: this.totalJobsProcessed,
      totalJobsFailed: this.totalJobsFailed,
      utilizationPercentage: this.getUtilization()
    };
  }

  /**
   * Resets pool stats
   */
  public reset(): void {
    this.totalJobsProcessed = 0;
    this.totalJobsFailed = 0;
    this.totalActiveTimeMs = 0;
    this.activeWorkers = 0;
    this.activeTimeStart = 0;
    this.poolStartTime = Date.now();
  }
}
