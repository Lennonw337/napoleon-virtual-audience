class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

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
export const startChat = () => call('/sessions', 'POST');
export const getChat = id => call(sessionPath(id));
export const sendTurn = (id, input) => call(sessionPath(id) + '/messages', 'POST', input);
export const deleteChat = id => call(sessionPath(id), 'DELETE');
