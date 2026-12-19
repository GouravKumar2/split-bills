// Small wrapper around fetch so every page talks to the backend the same way.

export function getToken() {
  return localStorage.getItem('token');
}

export function getUser() {
  const raw = localStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
}

export function saveLogin(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

export function clearLogin() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

// Usage: await api('/groups')  or  await api('/groups', { method: 'POST', body: {...} })
// Throws an Error with the backend's message when the response is not OK.
export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = 'Bearer ' + token;

  let res;
  try {
    res = await fetch('/api' + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Expired / invalid token: send the user back to login
    if (res.status === 401 && path !== '/login') {
      clearLogin();
      window.location.href = '/login';
    }
    throw new Error(data.error || 'Request failed');
  }
  return data;
}
