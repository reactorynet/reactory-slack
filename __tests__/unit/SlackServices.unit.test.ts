import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import crypto from 'crypto';

// The @service decorator registers the class with the server; a pass-through
// keeps these tests to the service code itself.
jest.mock('@reactory/server-core/application/decorators', () => ({
  __esModule: true,
  service: () => (target: unknown) => target,
}));

import SlackConfigurationService from '../../services/SlackConfigurationService';
import SlackWriterService from '../../services/SlackWriterService';

const SIGNING_SECRET = 'unit-test-signing-secret';
const ENV_KEYS = ['SLACK_SIGNING_SECRET', 'SLACK_BOT_TOKEN', 'SLACK_API_TOKEN'] as const;

function makeContext(): any {
  return { warn: jest.fn(), error: jest.fn(), info: jest.fn(), debug: jest.fn() };
}

function sign(timestamp: string, body: string, secret = SIGNING_SECRET): string {
  return `v0=${crypto.createHmac('sha256', secret).update(`v0:${timestamp}:${body}`, 'utf8').digest('hex')}`;
}

function nowSeconds(offset = 0): string {
  return String(Math.floor(Date.now() / 1000) + offset);
}

describe('Slack services', () => {
  const original: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      original[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
  });

  describe('SlackConfigurationService.validateWebhookSignature', () => {
    const body = '{"type":"event_callback"}';

    function makeService() {
      process.env.SLACK_SIGNING_SECRET = SIGNING_SECRET;
      return new SlackConfigurationService({} as any, makeContext());
    }

    it('accepts a correctly signed request with a current timestamp', () => {
      const ts = nowSeconds();
      expect(makeService().validateWebhookSignature(ts, body, sign(ts, body))).toBe(true);
    });

    it('accepts a timestamp just inside the five minute window', () => {
      const ts = nowSeconds(-(SlackConfigurationService.WEBHOOK_MAX_AGE_SECONDS - 5));
      expect(makeService().validateWebhookSignature(ts, body, sign(ts, body))).toBe(true);
    });

    it('rejects a correctly signed request older than five minutes', () => {
      const ts = nowSeconds(-(SlackConfigurationService.WEBHOOK_MAX_AGE_SECONDS + 5));
      expect(makeService().validateWebhookSignature(ts, body, sign(ts, body))).toBe(false);
    });

    it('rejects a correctly signed request more than five minutes in the future', () => {
      const ts = nowSeconds(SlackConfigurationService.WEBHOOK_MAX_AGE_SECONDS + 5);
      expect(makeService().validateWebhookSignature(ts, body, sign(ts, body))).toBe(false);
    });

    it.each(['', 'abc', '12.5', '-1', ' 1700000000'])('rejects the malformed timestamp %p', (ts) => {
      expect(makeService().validateWebhookSignature(ts, body, sign(ts, body))).toBe(false);
    });

    it('rejects a signature made with another secret', () => {
      const ts = nowSeconds();
      expect(makeService().validateWebhookSignature(ts, body, sign(ts, body, 'other-secret'))).toBe(false);
    });

    it('rejects a signature of the wrong length without logging an error', () => {
      const ts = nowSeconds();
      const service = makeService();
      expect(service.validateWebhookSignature(ts, body, 'v0=short')).toBe(false);
      expect(service.context.error).not.toHaveBeenCalled();
    });

    it('rejects every request when no signing secret is configured', () => {
      const service = new SlackConfigurationService({} as any, makeContext());
      const ts = nowSeconds();
      expect(service.validateWebhookSignature(ts, body, sign(ts, body))).toBe(false);
    });
  });

  describe('SlackWriterService token', () => {
    function postedAuthorization(fetchMock: jest.Mock): string | undefined {
      const init = fetchMock.mock.calls[0]?.[1] as { headers?: Record<string, string> } | undefined;
      return init?.headers?.Authorization;
    }

    let fetchMock: jest.Mock;
    const originalFetch = global.fetch;

    beforeEach(() => {
      fetchMock = jest.fn(async () => ({ json: async () => ({ ok: true, ts: '1.2', channel: 'C1' }) }));
      (global as any).fetch = fetchMock;
    });

    afterEach(() => {
      (global as any).fetch = originalFetch;
    });

    it('uses the SLACK_BOT_TOKEN passed in the service props over the environment', async () => {
      process.env.SLACK_BOT_TOKEN = 'xoxb-environment';
      const writer = new SlackWriterService({ SLACK_BOT_TOKEN: 'xoxb-from-props' } as any, makeContext());
      await writer.writeMessage('C1', 'hello');
      expect(postedAuthorization(fetchMock)).toBe('Bearer xoxb-from-props');
    });

    it('works with a props token when no environment token is set', async () => {
      const context = makeContext();
      const writer = new SlackWriterService({ SLACK_BOT_TOKEN: 'xoxb-from-props' } as any, context);
      const result = await writer.writeMessage('C1', 'hello');
      expect(result.ok).toBe(true);
      expect(context.warn).not.toHaveBeenCalled();
    });

    it('falls back to SLACK_BOT_TOKEN, then SLACK_API_TOKEN', async () => {
      process.env.SLACK_API_TOKEN = 'xoxp-api';
      await new SlackWriterService({} as any, makeContext()).writeMessage('C1', 'hello');
      expect(postedAuthorization(fetchMock)).toBe('Bearer xoxp-api');

      fetchMock.mockClear();
      process.env.SLACK_BOT_TOKEN = 'xoxb-environment';
      await new SlackWriterService({ SLACK_BOT_TOKEN: '  ' } as any, makeContext()).writeMessage('C1', 'hello');
      expect(postedAuthorization(fetchMock)).toBe('Bearer xoxb-environment');
    });
  });
});
