const localHosts = new Set(['localhost', '127.0.0.1']);

export const environment = {
  production: false,
  apiUrl:
    typeof window !== 'undefined' && !localHosts.has(window.location.hostname)
      ? `${window.location.origin}/api`
      : 'http://localhost:8080',
};
