export const environment = {
  production: true,
  apiUrl:
    typeof window !== 'undefined' && !window.location.origin.includes('localhost')
      ? `${window.location.origin}/api`
      : 'http://localhost:8080',
};
