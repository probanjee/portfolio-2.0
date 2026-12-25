import { portfolioData } from '../data/portfolioData.js';

const DEFAULT_CONTACT_EMAIL = portfolioData.personalInfo.email || 'prosunbanerjee8@gmail.com';
export const FORMSUBMIT_ENDPOINT = `https://formsubmit.co/ajax/${DEFAULT_CONTACT_EMAIL}`;

// Do not bypass server-side validation, origin checks, or rate limiting.
const NON_RETRYABLE_API_STATUSES = new Set([400, 403, 422, 429]);

const readJsonSafely = async (response) => {
  const contentType = response.headers?.get?.('content-type') || '';
  if (contentType && !contentType.includes('application/json')) {
    return null;
  }

  try {
    return await response.json();
  } catch {
    return null;
  }
};

const submitViaFormSubmit = async (payload, { fetchFn, endpoint, apiFailureMessage }) => {
  // Mirror server honeypot protection when falling back away from /api/contact.
  if (typeof payload.website === 'string' && payload.website.trim().length > 0) {
    throw new Error('Invalid request.');
  }

  const subjectLine = payload.subject || `New message from ${payload.name}`;
  const pageUrl = typeof globalThis.location?.href === 'string' ? globalThis.location.href : '';

  try {
    const response = await fetchFn(endpoint, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      credentials: 'omit',
      body: JSON.stringify({
        name: payload.name,
        email: payload.email,
        subject: subjectLine,
        message: payload.message,
        _replyto: payload.email,
        _subject: `Portfolio Contact - ${subjectLine}`,
        _template: 'table',
        _captcha: 'false',
        _honey: '',
        ...(pageUrl ? { _url: pageUrl } : {}),
      }),
    });

    const data = (await readJsonSafely(response)) || {};
    const accepted = data.success === true || data.success === 'true';

    if (response.ok && accepted) {
      return {
        provider: 'formsubmit',
        message: data.message || 'Message delivered via FormSubmit.',
      };
    }

    throw new Error(
      data.message || data.error || apiFailureMessage || 'Transmission failed. Please try again.',
    );
  } catch (error) {
    const detail =
      error?.message && error.message !== 'Failed to fetch'
        ? error.message
        : apiFailureMessage || 'Backup mail relay could not be reached from this browser.';
    throw new Error(detail);
  }
};

/**
 * Submits a validated contact payload to /api/contact first, and automatically
 * falls back to the keyless FormSubmit AJAX relay when the server mail backend
 * is unconfigured or unavailable (zero API keys in frontend code).
 * @param {{ name: string, email: string, subject?: string, message: string, website?: string }} payload
 * @param {{ fetchFn?: typeof fetch, fallbackEndpoint?: string, onFallback?: (reason: string) => void }} [options]
 * @returns {Promise<{ provider: 'api' | 'formsubmit', message: string }>}
 */
export const submitContactForm = async (payload, options = {}) => {
  const fetchFn = options.fetchFn || globalThis.fetch;
  const fallbackEndpoint = options.fallbackEndpoint ?? FORMSUBMIT_ENDPOINT;
  let apiFailureMessage = '';

  try {
    const response = await fetchFn('/api/contact', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      // Keep same-origin Vercel Authentication cookies for protected preview deployments.
      // Cross-origin credentials are not sent because this request stays on the current origin.
      credentials: 'same-origin',
      body: JSON.stringify(payload),
    });

    const data = (await readJsonSafely(response)) || {};

    if (response.ok && data.success !== false) {
      return {
        provider: 'api',
        message: data.message || 'Message delivered successfully.',
      };
    }

    apiFailureMessage =
      data.message || data.error || `Contact service unavailable (HTTP ${response.status}).`;

    if (NON_RETRYABLE_API_STATUSES.has(response.status)) {
      throw Object.assign(new Error(apiFailureMessage), { nonRetryable: true });
    }
  } catch (error) {
    if (error?.nonRetryable) {
      throw error;
    }
    apiFailureMessage = apiFailureMessage || error?.message || 'Unable to reach /api/contact.';
  }

  if (!fallbackEndpoint) {
    throw new Error(apiFailureMessage || 'Transmission failed. Please try again.');
  }

  options.onFallback?.('Primary mail API unavailable; routing via FormSubmit relay...');

  return submitViaFormSubmit(payload, {
    fetchFn,
    endpoint: fallbackEndpoint,
    apiFailureMessage,
  });
};
