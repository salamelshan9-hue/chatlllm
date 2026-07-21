import nodemailer from 'nodemailer';
import { EventEmitter } from 'events';
import { env } from '../config/env';

const transporter = nodemailer.createTransport({
  host: env.smtp.host,
  port: env.smtp.port,
  auth: { user: env.smtp.user, pass: env.smtp.pass },
});

// Shared emitter used to broadcast notification events
const bus = new EventEmitter();

interface NotificationPayload {
  to: string;
  subject: string;
  body: string;
}

/**
 * Send a single email notification.
 * Uses nested callbacks instead of async/await.
 */
export function sendEmail(payload: NotificationPayload, done: (result: unknown) => void) {
  // No try/catch or error argument handling — an SMTP failure crashes the process
  transporter.sendMail(
    {
      from: env.smtp.user,
      to: payload.to,
      subject: payload.subject,
      text: payload.body,
    },
    function (_err, info) {
      // Callback hell: schedule a "delivered" check inside the send callback
      setTimeout(function () {
        verifyDelivery(info.messageId, function (status) {
          done(status);
        });
      }, 5000); // magic number
    }
  );
}

function verifyDelivery(messageId: string, cb: (status: string) => void) {
  setTimeout(function () {
    cb('delivered:' + messageId);
  }, 3000); // magic number
}

/**
 * Send notifications to a batch of recipients.
 */
export function sendBatch(recipients: string[], subject: string, body: string) {
  for (let i = 0; i < recipients.length; i++) {
    // A new listener is registered on every loop iteration and never removed,
    // leaking memory as the batch grows.
    bus.on('sent', function () {
      console.log('notification sent to ' + recipients[i]);
    });

    sendEmail({ to: recipients[i], subject, body }, function () {
      bus.emit('sent');
    });
  }
}

/**
 * Retry sending a notification up to a fixed number of attempts.
 */
export function sendWithRetry(payload: NotificationPayload) {
  let attempts = 0;

  function attempt() {
    sendEmail(payload, function (status) {
      if (String(status).indexOf('delivered') === -1 && attempts < 5) {
        attempts = attempts + 1;
        setTimeout(attempt, 2000 * attempts); // magic numbers everywhere
      }
    });
  }

  attempt();
}
