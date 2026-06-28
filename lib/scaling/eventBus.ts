export type EventCallback = (payload: any) => Promise<void>;

export class EventBus {
  private static instance: EventBus;
  private subscribers: Map<string, EventCallback[]> = new Map();
  
  // Backpressure monitoring
  private pendingCounts: Map<string, number> = new Map();
  private maxPendingThreshold = 5000; // backpressure threshold

  // Rate Limiting (Token Bucket algorithm per topic)
  private tokens: Map<string, number> = new Map();
  private lastRefill: Map<string, number> = new Map();
  private rateLimitPerSec = 10000; // max 10k events per second per topic
  private maxBurst = 15000; // max burst size

  // Metrics
  private totalPublished = 0;
  private totalThrottled = 0;
  private totalBackpressured = 0;

  private constructor() {}

  public static getInstance(): EventBus {
    if (!EventBus.instance) {
      EventBus.instance = new EventBus();
    }
    return EventBus.instance;
  }

  /**
   * Configure rate limits and backpressure thresholds.
   */
  public configure(options: { rateLimitPerSec?: number; maxBurst?: number; maxPendingThreshold?: number }): void {
    if (options.rateLimitPerSec !== undefined) this.rateLimitPerSec = options.rateLimitPerSec;
    if (options.maxBurst !== undefined) this.maxBurst = options.maxBurst;
    if (options.maxPendingThreshold !== undefined) this.maxPendingThreshold = options.maxPendingThreshold;
  }

  /**
   * Subscribe to a topic with a callback.
   */
  public subscribe(topic: string, callback: EventCallback): void {
    if (!this.subscribers.has(topic)) {
      this.subscribers.set(topic, []);
      this.pendingCounts.set(topic, 0);
    }
    this.subscribers.get(topic)!.push(callback);
  }

  /**
   * Publishes an event to a topic.
   * Enforces Rate Limiting and Backpressure protection.
   */
  public async publish(topic: string, payload: any): Promise<boolean> {
    // 1. Rate Limiting Check
    if (!this.checkRateLimit(topic)) {
      this.totalThrottled++;
      throw new Error(`Rate limit exceeded for topic: ${topic}. Max ${this.rateLimitPerSec} events/sec.`);
    }

    // 2. Backpressure Check
    const pending = this.pendingCounts.get(topic) || 0;
    if (pending >= this.maxPendingThreshold) {
      this.totalBackpressured++;
      throw new Error(`Backpressure limit reached for topic: ${topic}. Subscriber queue overloaded (${pending} pending).`);
    }

    const callbacks = this.subscribers.get(topic) || [];
    if (callbacks.length === 0) return true;

    // Increment pending counts before asynchronous triggers
    this.pendingCounts.set(topic, pending + callbacks.length);
    this.totalPublished++;

    // Fire notifications asynchronously to prevent blocking the publisher
    for (const callback of callbacks) {
      this.triggerSubscriber(topic, callback, payload);
    }

    return true;
  }

  /**
   * Helper to trigger a subscriber and decrement pending count when done.
   */
  private async triggerSubscriber(topic: string, callback: EventCallback, payload: any): Promise<void> {
    try {
      await callback(payload);
    } catch (err) {
      console.error(`[EventBus] Subscriber error on topic ${topic}:`, err);
    } finally {
      const current = this.pendingCounts.get(topic) || 1;
      this.pendingCounts.set(topic, Math.max(0, current - 1));
    }
  }

  /**
   * Token Bucket Rate Limiter
   */
  private checkRateLimit(topic: string): boolean {
    const now = Date.now();
    const lastRefillTime = this.lastRefill.get(topic) || now;
    const currentTokens = this.tokens.get(topic) ?? this.maxBurst;

    // Calculate time elapsed and refill tokens
    const elapsedSec = (now - lastRefillTime) / 1000;
    const refillTokens = elapsedSec * this.rateLimitPerSec;
    const newTokens = Math.min(this.maxBurst, currentTokens + refillTokens);

    this.lastRefill.set(topic, now);

    if (newTokens >= 1) {
      this.tokens.set(topic, newTokens - 1);
      return true;
    }

    this.tokens.set(topic, newTokens);
    return false;
  }

  /**
   * Return pending subscriber event counts per topic (for monitoring).
   */
  public getPendingCount(topic: string): number {
    return this.pendingCounts.get(topic) || 0;
  }

  /**
   * Returns current EventBus stats.
   */
  public getStats() {
    const pendingBreakdown: Record<string, number> = {};
    for (const [topic, count] of this.pendingCounts.entries()) {
      pendingBreakdown[topic] = count;
    }

    return {
      totalPublished: this.totalPublished,
      totalThrottled: this.totalThrottled,
      totalBackpressured: this.totalBackpressured,
      pendingCounts: pendingBreakdown
    };
  }

  /**
   * Resets the event bus state.
   */
  public reset(): void {
    this.subscribers.clear();
    this.pendingCounts.clear();
    this.tokens.clear();
    this.lastRefill.clear();
    this.totalPublished = 0;
    this.totalThrottled = 0;
    this.totalBackpressured = 0;
  }
}
