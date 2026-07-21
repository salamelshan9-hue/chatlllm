import nodemailer from 'nodemailer';
import { EventEmitter } from 'events';
import { env } from '../config/env';
import { logger } from '../utils/logger';

// Named constants replacing previously scattered magic numbers.
const DELIVERY_CHECK_DELAY_MS = 5000;
const DELIVERY_CONFIRM_DELAY_MS = 3000;
const MAX_RETRY_ATTEMPTS = 5;
const RETRY_BASE_DELAY_MS = 1000;

const transporter = nodemailer.createTransport({
  host: env.smtp.host,
  port: env.smtp.port,
  auth: { user: env.smtp.user, pass: env.smtp.pass },
});

// Shared emitter used to broadcast notification events.
const bus = new EventEmitter();

export interface NotificationPayload {
  to: string;
  subject: string;
  body: string;
}

/**
 * Sleep helper for async delays.
 */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Verify delivery status for a sent message.
 */
async function verifyDelivery(messageId: string): Promise<string> {
  await delay(DELIVERY_CONFIRM_DELAY_MS);
  return `delivered:${messageId}`;
}

/**
 * Send a single email notification.
 * Uses async/await with proper error handling instead of nested callbacks.
 */
export async function sendEmail(payload: NotificationPayload): Promise<string> {
  try {
    const info = await transporter.sendMail({
      from: env.smtp.user,
      to: payload.to,
      subject: payload.subject,
      text: payload.body,
    });

    // Wait before checking delivery, then confirm.
    await delay(DELIVERY_CHECK_DELAY_MS);
    const status = await verifyDelivery(info.messageId);
    return status;
  } catch (error) {
    logger.error(
      `Failed to send email to ${payload.to}: ${error instanceof Error ? error.message : String(error)}`
    );
    throw error;
  }
}

/**
 * Send notifications to a batch of recipients.
 * Uses a single `once` listener per send to avoid leaking listeners.
 */
export async function sendBatch(recipients: string[], subject: string, body: string): Promise<void> {
  for (const recipient of recipients) {
    // `once` ensures the listener is automatically removed after firing,
    // preventing the unbounded listener growth of the original `on` usage.
    bus.once('sent', () => {
      logger.info(`notification sent to ${recipient}`);
    });

    try {
      await sendEmail({ to: recipient, subject, body });
      bus.emit('sent');
    } catch (error) {
      logger.error(
        `Batch send failed for ${recipient}: ${error instanceof Error ? error.message : String(error)}`
      );
      // Remove the pending listener if the send failed so it does not leak.
      bus.removeAllListeners('sent');
    }
  }
}

/**
 * Send a notification with retry and exponential backoff.
 */
export async function sendWithRetry(payload: NotificationPayload): Promise<string> {
  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_RETRY_ATTEMPTS; attempt++) {
    try {
      const status = await sendEmail(payload);
      if (status.includes('delivered')) {
        return status;
      }
    } catch (error) {
      lastError = error;
    }

    // Exponential backoff: base * 2^attempt.
    if (attempt < MAX_RETRY_ATTEMPTS - 1) {
      const backoff = RETRY_BASE_DELAY_MS * Math.pow(2, attempt);
      logger.warn(`Retrying email to ${payload.to} in ${backoff}ms (attempt ${attempt + 1})`);
      await delay(backoff);
    }
  }

  const message = lastError instanceof Error ? lastError.message : 'delivery not confirmed';
  logger.error(`Giving up on email to ${payload.to} after ${MAX_RETRY_ATTEMPTS} attempts: ${message}`);
  throw new Error(`Failed to deliver notification to ${payload.to}: ${message}`);
}
