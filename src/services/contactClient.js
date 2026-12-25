export const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';
// Public Web3Forms form routing key (designed by Web3Forms for client-side use).
// Override with VITE_WEB3FORMS_ACCESS_KEY if you generate a new form key at web3forms.com.
export const DEFAULT_WEB3FORMS_ACCESS_KEY = '209ed491-edb1-43d9-905a-c2d950a80257';

// Do not bypass server-side validation, origin checks, or rate limiting.
const NON_RETRYABLE_API_STATUSES = new Set([400, 403, 422, 429]);

/**
 * Resolves the active Web3Forms access key from Vite env or the configured default.
 * @returns {string}
 */
export const getWeb3FormsAccessKey = () =>
  String(import.meta.env?.VITE_WEB3FORMS_ACCESS_KEY || DEFAULT_WEB3FORMS_ACCESS_KEY || '').trim();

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

const submitViaWeb3Forms = async (payload, { fetchFn, endpoint, accessKey }) => {
  // Mirror server honeypot protection when falling back away from /api/contact.
  if (typeof payload.website === 'string' && payload.website.trim().length > 0) {
    throw new Error('Invalid request.');
  }

  // Use FormData with no custom headers so browsers send a simple CORS POST (no OPTIONS preflight).
  const formData = new FormData();
  formData.append('access_key', accessKey);
  formData.append('name', payload.name);
  formData.append('email', payload.email);
  formData.append(
    'subject',
    payload.subject
      ? `Portfolio Contact - ${payload.subject}`
      : `Portfolio Contact from ${payload.name}`,
  );
  formData.append('message', payload.message);
  formData.append('from_name', `${payload.name} (Portfolio)`);
  formData.append('replyto', payload.email);

  let response;
  try {
    response = await fetchFn(endpoint, {
      method: 'POST',
      credentials: 'omit',
      body: formData,
    });
  } catch (networkError) {
    const detail =
      networkError?.message && networkError.message !== 'Failed to fetch'
        ? `Web3Forms request failed: ${networkError.message}`
        : 'Could not reach Web3Forms from this browser. Please check your connection or ad blocker.';
    throw new Error(detail);
  }

  const data = (await readJsonSafely(response)) || {};
  const accepted = data.success === true || data.success === 'true';

  if (response.ok && accepted) {
    return {
      provider: 'web3forms',
      message: data.message || 'Message delivered via Web3Forms.',
    };
  }

  throw new Error(
    data.message || data.error || `Web3Forms rejected the submission (HTTP ${response.status}).`,
  );
};

/**
 * Submits a validated contact payload to /api/contact first, and automatically
 * falls back to Web3Forms AJAX (FormData) when the server mail backend is
 * unconfigured or unavailable.
 * @param {{ name: string, email: string, subject?: string, message: string, website?: string }} payload
 * @param {{ fetchFn?: typeof fetch, web3formsKey?: string, fallbackEndpoint?: string, onFallback?: (reason: string) => void }} [options]
 * @returns {Promise<{ provider: 'api' | 'web3forms', message: string }>}
 */
export const submitContactForm = async (payload, options = {}) => {
  const fetchFn = options.fetchFn || globalThis.fetch;
  const fallbackEndpoint = options.fallbackEndpoint ?? WEB3FORMS_ENDPOINT;
  const web3formsKey =
    options.web3formsKey !== undefined
      ? String(options.web3formsKey).trim()
      : getWeb3FormsAccessKey();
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

  if (!web3formsKey || !fallbackEndpoint) {
    throw new Error(apiFailureMessage || 'Transmission failed. Please try again.');
  }

  options.onFallback?.('Primary mail API unavailable; routing via Web3Forms...');

  return submitViaWeb3Forms(payload, {
    fetchFn,
    endpoint: fallbackEndpoint,
    accessKey: web3formsKey,
  });
};
