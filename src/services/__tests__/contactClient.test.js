import { describe, it, expect, vi } from 'vitest';
import {
  DEFAULT_WEB3FORMS_ACCESS_KEY,
  WEB3FORMS_ENDPOINT,
  submitContactForm,
} from '../contactClient';

const SAMPLE_PAYLOAD = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  subject: 'Collaboration',
  message: 'Testing server-only contact delivery flow.',
  website: '',
};

describe('contactClient', () => {
  it('submits to /api/contact first with same-origin credentials', async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: true, message: 'Message delivered successfully.' }),
    });

    const result = await submitContactForm(SAMPLE_PAYLOAD, { fetchFn });

    expect(result).toEqual({
      provider: 'api',
      message: 'Message delivered successfully.',
    });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn.mock.calls[0][0]).toBe('/api/contact');
    expect(fetchFn.mock.calls[0][1].credentials).toBe('same-origin');
  });

  it('throws immediately on non-retryable /api/contact errors without falling back', async () => {
    for (const status of [400, 403, 422, 429]) {
      const fetchFn = vi.fn().mockResolvedValue({
        ok: false,
        status,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ success: false, message: `Rejected (${status})` }),
      });

      await expect(submitContactForm(SAMPLE_PAYLOAD, { fetchFn })).rejects.toThrow(
        `Rejected (${status})`,
      );
      expect(fetchFn).toHaveBeenCalledTimes(1);
    }
  });

  it('falls back to Web3Forms FormData when /api/contact is unconfigured (503)', async () => {
    const onFallback = vi.fn();
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          success: false,
          code: 'MAIL_NOT_CONFIGURED',
          message: 'Mail server is not configured yet.',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          success: true,
          message: 'Email sent successfully!',
        }),
      });

    const result = await submitContactForm(SAMPLE_PAYLOAD, { fetchFn, onFallback });

    expect(result).toEqual({
      provider: 'web3forms',
      message: 'Email sent successfully!',
    });
    expect(onFallback).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(fetchFn.mock.calls[1][0]).toBe(WEB3FORMS_ENDPOINT);
    expect(fetchFn.mock.calls[1][1].credentials).toBe('omit');
    expect(fetchFn.mock.calls[1][1].headers).toBeUndefined();

    const body = fetchFn.mock.calls[1][1].body;
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('access_key')).toBe(DEFAULT_WEB3FORMS_ACCESS_KEY);
    expect(body.get('name')).toBe('Ada Lovelace');
    expect(body.get('email')).toBe('ada@example.com');
    expect(body.get('subject')).toBe('Portfolio Contact - Collaboration');
    expect(body.get('message')).toBe('Testing server-only contact delivery flow.');
    expect(body.get('from_name')).toBe('Ada Lovelace (Portfolio)');
    expect(body.get('replyto')).toBe('ada@example.com');
  });

  it('surfaces real Web3Forms rejection messages instead of masking them with /api/contact errors', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ success: false, message: 'Mail server is not configured yet.' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        headers: new Headers({ 'content-type': 'text/html' }),
      });

    await expect(submitContactForm(SAMPLE_PAYLOAD, { fetchFn })).rejects.toThrow(
      'Web3Forms rejected the submission (HTTP 403).',
    );
  });

  it('surfaces a Web3Forms network error instead of masking it with /api/contact errors', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        headers: new Headers({ 'content-type': 'text/plain' }),
      })
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(submitContactForm(SAMPLE_PAYLOAD, { fetchFn })).rejects.toThrow(
      'Could not reach Web3Forms from this browser.',
    );
  });

  it('blocks honeypot submissions even when falling back away from /api/contact', async () => {
    const fetchFn = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(
      submitContactForm({ ...SAMPLE_PAYLOAD, website: 'https://spam.example' }, { fetchFn }),
    ).rejects.toThrow('Invalid request.');
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});
