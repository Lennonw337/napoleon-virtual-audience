/** @file Browser client for the Express conversation API. */

/** Request error. `status` is undefined when the server could not be reached. */
class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

/**
 * Sends an API request with an eight-second timeout.
 * @param {string} path Path below /api.
 * @param {string} [method] HTTP method.
 * @param {object} [body] JSON body.
 * @returns {Promise<object|undefined>} Response data; undefined for 204.
 * @throws {ApiError} If the request fails or the reply is not valid JSON.
 */
async function call(path, method = 'GET', body) {
  let response;
  try {
    response = await fetch('/api' + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new ApiError('Could not reach the audience. Check that the server is running and try again.');
  }
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new ApiError(data?.error ?? 'The server could not complete the request.', response.status);
  return data;
}

const sessionPath = id => '/sessions/' + encodeURIComponent(id);
/** Starts a new audience. */
export const startChat = () => call('/sessions', 'POST');
/** Loads a saved audience. */
export const getChat = id => call(sessionPath(id));
/** Sends a typed message or a choice ID. */
export const sendTurn = (id, input) => call(sessionPath(id) + '/messages', 'POST', input);
/** Deletes an audience from the server. */
export const deleteChat = id => call(sessionPath(id), 'DELETE');
