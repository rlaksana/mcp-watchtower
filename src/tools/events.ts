import { z } from 'zod';
import { Logger } from '../server/logger';
import { MetricsCollector } from '../server/metrics';
import { EventRingBuffer } from '../events/ring-buffer';
import { DebugEvent } from '../schemas/index';

/**
 * dap.events tool implementation
 *
 * Manages debugging events and provides event polling functionality
 */
export class DapEventsTool {
  private logger: Logger;
  private metrics: MetricsCollector;
  private eventBuffer: EventRingBuffer;

  constructor() {
    this.logger = new Logger('dap.events');
    this.metrics = MetricsCollector.getInstance();
    this.eventBuffer = new EventRingBuffer(1000); // 1000 events capacity
  }

  /**
   * Execute the dap.events tool
   */
  async execute(args: any): Promise<any> {
    this.metrics.startTimer('dap.events.tool');
    this.metrics.increment('dap.events.poll.count');

    try {
      // Validate input
      const validatedArgs = this.validateArgs(args);

      this.logger.debug('Polling events', {
        filter: validatedArgs.filter,
        cursor: validatedArgs.cursor,
        limit: validatedArgs.limit,
      });

      // Get events from buffer
      const events = this.getEvents(validatedArgs);

      this.logger.info('Events polled', {
        eventCount: events.length,
        filter: validatedArgs.filter,
      });

      this.metrics.stopTimer('dap.events.tool');

      return this.createSuccessResponse({
        events,
        cursor: events.length > 0 ? events[events.length - 1]?.event_id : null,
      });
    } catch (error) {
      this.logger.error('dap.events failed:', error);
      this.metrics.increment('dap.events.error.count');
      this.metrics.stopTimer('dap.events.tool');

      return this.createErrorResponse((error as Error).message);
    }
  }

  /**
   * Validate input arguments
   */
  private validateArgs(args: any): any {
    const schema = z.object({
      filter: z
        .enum(['all', 'breakpoint', 'module', 'thread', 'variables'])
        .optional()
        .default('all'),
      cursor: z.string().optional(),
      limit: z.number().min(1).max(1000).default(100),
    });

    return schema.parse(args);
  }

  /**
   * Get events from buffer based on filter criteria
   */
  private getEvents(args: any): DebugEvent[] {
    let events = this.eventBuffer.getAll();

    // Apply filter if specified
    if (args.filter && args.filter !== 'all') {
      events = events.filter(event => event.event_type === args.filter);
    }

    // Apply cursor if specified
    if (args.cursor) {
      const startIndex = events.findIndex(event => event.event_id === args.cursor);
      if (startIndex !== -1) {
        events = events.slice(startIndex + 1);
      }
    }

    // Apply limit
    if (args.limit && args.limit > 0) {
      events = events.slice(0, args.limit);
    }

    return events;
  }

  /**
   * Add an event to the buffer (for internal use)
   */
  public addEvent(event: DebugEvent): void {
    this.eventBuffer.add(event);
  }

  /**
   * Create success response
   */
  private createSuccessResponse(body: any) {
    return {
      type: 'response',
      seq: 1,
      command: 'events',
      request_seq: 1,
      success: true,
      body,
    };
  }

  /**
   * Create error response
   */
  private createErrorResponse(message: string) {
    return {
      type: 'response',
      seq: 1,
      command: 'events',
      request_seq: 1,
      success: false,
      message,
      body: {
        error: 'Failed to poll events',
        format: `{message}`,
        showUser: true,
      },
    };
  }
}

// Singleton instance
export const dapEventsTool = new DapEventsTool();

// Tool execution function
export async function executeDapEvents(args: any): Promise<any> {
  return await dapEventsTool.execute(args);
}
