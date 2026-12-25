import { describe, it, expect, vi } from 'vitest';
import { FORMSUBMIT_ENDPOINT, submitContactForm } from '../contactClient';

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

  it('falls back to FormSubmit AJAX when /api/contact is unconfigured (503)', async () => {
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
          success: 'true',
          message: 'The form was submitted successfully.',
        }),
      });

    const result = await submitContactForm(SAMPLE_PAYLOAD, { fetchFn, onFallback });

    expect(result).toEqual({
      provider: 'formsubmit',
      message: 'The form was submitted successfully.',
    });
    expect(onFallback).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(fetchFn.mock.calls[1][0]).toBe(FORMSUBMIT_ENDPOINT);
    expect(fetchFn.mock.calls[1][1].credentials).toBe('omit');

    const body = JSON.parse(fetchFn.mock.calls[1][1].body);
    expect(body).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      subject: 'Collaboration',
      message: 'Testing server-only contact delivery flow.',
      _replyto: 'ada@example.com',
      _subject: 'Portfolio Contact - Collaboration',
      _template: 'table',
      _captcha: 'false',
      _honey: '',
    });
  });

  it('surfaces FormSubmit activation or failure messages instead of faking success', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ success: false, message: 'Mail server is not configured yet.' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          success: 'false',
          message: 'This form needs Activation. Check your inbox.',
        }),
      });

    await expect(submitContactForm(SAMPLE_PAYLOAD, { fetchFn })).rejects.toThrow(
      'This form needs Activation. Check your inbox.',
    );
  });

  it('preserves the primary error when /api/contact returns non-JSON and fallback fails', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        headers: new Headers({ 'content-type': 'text/plain' }),
      })
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(submitContactForm(SAMPLE_PAYLOAD, { fetchFn })).rejects.toThrow(
      'Contact service unavailable (HTTP 503).',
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
