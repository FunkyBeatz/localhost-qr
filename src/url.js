'use strict';

/**
 * Normalize a route path to always start with a single leading slash.
 * Empty / missing path becomes "". Query/hash suffixes are preserved.
 * @param {string | null | undefined} route
 * @returns {string}
 */
function normalizePath(route) {
  if (route == null) return '';
  const trimmed = String(route).trim();
  if (!trimmed || trimmed === '/') return '';

  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  // Collapse duplicate leading slashes but keep the rest intact.
  return withSlash.replace(/^\/+/, '/');
}

/**
 * Build a LAN URL for the QR payload and display.
 * @param {{ host: string, port: number | string, path?: string | null, https?: boolean }} options
 * @returns {string}
 */
function buildUrl({ host, port, path = '', https = false }) {
  if (!host || typeof host !== 'string' || !host.trim()) {
    throw new Error('host is required');
  }

  const portNumber = Number(port);
  if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) {
    throw new Error(`Invalid port: ${port}`);
  }

  const protocol = https ? 'https' : 'http';
  const normalizedPath = normalizePath(path);
  return `${protocol}://${host.trim()}:${portNumber}${normalizedPath}`;
}

module.exports = {
  normalizePath,
  buildUrl,
};
