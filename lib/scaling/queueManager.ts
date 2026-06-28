export type QueueEventType = 'interview' | 'telemetry' | 'evaluation' | 'replay' | 'email';
export type QueuePriority = 'high' | 'medium' | 'low';

export interface QueueEvent {
  id: string;
  type: QueueEventType;
  priority: QueuePriority;
  payload: any;
  timestamp: number;
  retryCount: number;
  maxRetries: number;
  lastError?: string;
  nextAttemptTime?: number;
}

class FastQueue {
  private high: (QueueEvent | null)[] = [];
  private medium: (QueueEvent | null)[] = [];
  private low: (QueueEvent | null)[] = [];

  private highHead = 0;
  private mediumHead = 0;
  private lowHead = 0;

  private size = 0;

  public enqueue(event: QueueEvent) {
    if (event.priority === 'high') {
      this.high.push(event);
    } else if (event.priority === 'medium') {
      this.medium.push(event);
    } else {
      this.low.push(event);
    }
    this.size++;
  }

  public dequeue(now: number): QueueEvent | null {
    const resHigh = this.dequeueFromList(this.high, this.highHead, now);
    if (resHigh) {
      this.highHead = resHigh.newHead;
      this.size--;
      return resHigh.event;
    }
    const resMedium = this.dequeueFromList(this.medium, this.mediumHead, now);
    if (resMedium) {
      this.mediumHead = resMedium.newHead;
      this.size--;
      return resMedium.event;
    }
    const resLow = this.dequeueFromList(this.low, this.lowHead, now);
    if (resLow) {
      this.lowHead = resLow.newHead;
      this.size--;
      return resLow.event;
    }
    return null;
  }

  private dequeueFromList(list: (QueueEvent | null)[], head: number, now: number): { event: QueueEvent, newHead: number } | null {
    let current = head;
    while (current < list.length) {
      const event = list[current];
      if (event === null) {
        current++;
        continue;
      }
      if (!event.nextAttemptTime || event.nextAttemptTime <= now) {
        list[current] = null;
        let newHead = current;
        if (current === head) {
          newHead = current + 1;
        }
        return { event, newHead };
      }
      current++;
    }
    return null;
  }

  public getLength(): number {
    return this.size;
  }

  public clear() {
    this.high = [];
    this.medium = [];
    this.low = [];
    this.highHead = 0;
    this.mediumHead = 0;
    this.lowHead = 0;
    this.size = 0;
  }
}

export class QueueManager {
  private static instance: QueueManager;
  
  // In-memory priority queues separated by event type
  private queues: Record<QueueEventType, FastQueue> = {
    interview: new FastQueue(),
    telemetry: new FastQueue(),
    evaluation: new FastQueue(),
    replay: new FastQueue(),
    email: new FastQueue(),
  };

  // Dead Letter Queues (DLQ) for failed events
  private dlq: QueueEvent[] = [];

  // Metrics for monitoring
  private totalEnqueued = 0;
  private totalDequeued = 0;
  private totalRetried = 0;
  private totalDLQ = 0;

  private constructor() {}

  public static getInstance(): QueueManager {
    if (!QueueManager.instance) {
      QueueManager.instance = new QueueManager();
    }
    return QueueManager.instance;
  }

  /**
   * Enqueues an event.
   */
  public enqueue(event: Omit<QueueEvent, 'retryCount' | 'timestamp'> & { retryCount?: number; timestamp?: number }): void {
    const fullEvent: QueueEvent = {
      retryCount: 0,
      timestamp: Date.now(),
      ...event,
    };

    const targetQueue = this.queues[fullEvent.type];
    targetQueue.enqueue(fullEvent);
    this.totalEnqueued++;
  }

  /**
   * Dequeues the next available event of a specific type that is ready for processing.
   */
  public dequeue(type: QueueEventType): QueueEvent | null {
    const targetQueue = this.queues[type];
    const event = targetQueue.dequeue(Date.now());
    if (event) {
      this.totalDequeued++;
    }
    return event;
  }

  /**
   * Records a task failure. Evaluates retry limits, applies exponential backoff,
   * or moves the event to the Dead Letter Queue (DLQ).
   */
  public handleFailure(event: QueueEvent, error: string): void {
    event.retryCount++;
    event.lastError = error;

    if (event.retryCount >= event.maxRetries) {
      // Move to DLQ
      this.dlq.push(event);
      this.totalDLQ++;
      console.error(`[QueueManager] Event ${event.id} (${event.type}) exceeded max retries. Moved to DLQ. Error: ${error}`);
    } else {
      // Apply exponential backoff: 100ms, 200ms, 400ms...
      const backoffDelay = 100 * Math.pow(2, event.retryCount - 1);
      event.nextAttemptTime = Date.now() + backoffDelay;
      this.totalRetried++;
      
      // Re-enqueue
      const targetQueue = this.queues[event.type];
      targetQueue.enqueue(event);
    }
  }

  /**
   * Returns current queue depth for a specific event type, or all.
   */
  public getQueueDepth(type?: QueueEventType): number {
    if (type) {
      return this.queues[type].getLength();
    }
    return Object.values(this.queues).reduce((sum, q) => sum + q.getLength(), 0);
  }

  /**
   * Returns list of dead lettered events.
   */
  public getDLQ(): QueueEvent[] {
    return [...this.dlq];
  }

  /**
   * Clears DLQ for testing or admin cleanup.
   */
  public clearDLQ(): void {
    this.dlq = [];
  }

  /**
   * Retrieves current stats.
   */
  public getStats() {
    const breakdown: Record<QueueEventType, number> = {} as any;
    for (const type of Object.keys(this.queues) as QueueEventType[]) {
      breakdown[type] = this.queues[type].getLength();
    }

    return {
      totalEnqueued: this.totalEnqueued,
      totalDequeued: this.totalDequeued,
      totalRetried: this.totalRetried,
      totalDLQ: this.totalDLQ,
      queueDepths: breakdown,
      dlqCount: this.dlq.length
    };
  }

  /**
   * Reset instance (mainly for test suites)
   */
  public reset(): void {
    for (const type of Object.keys(this.queues) as QueueEventType[]) {
      this.queues[type].clear();
    }
    this.dlq = [];
    this.totalEnqueued = 0;
    this.totalDequeued = 0;
    this.totalRetried = 0;
    this.totalDLQ = 0;
  }
}
