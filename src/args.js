'use strict';

const { isIPv4 } = require('./lan');

/**
 * @typedef {{
 *   help: boolean,
 *   version: boolean,
 *   https: boolean,
 *   host: string | null,
 *   path: string | null,
 *   port: number | null,
 *   errors: string[],
 * }} CliOptions
 */

/**
 * @param {string} host
 * @returns {boolean}
 */
function isValidHostOverride(host) {
  return isIPv4(host);
}

/**
 * Parse CLI argv (without node/script path).
 * @param {string[]} argv
 * @returns {CliOptions}
 */
function parseArgs(argv) {
  /** @type {CliOptions} */
  const options = {
    help: false,
    version: false,
    https: false,
    host: null,
    path: null,
    port: null,
    errors: [],
  };

  const args = Array.isArray(argv) ? [...argv] : [];

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];

    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }

    if (arg === '--version' || arg === '-v') {
      options.version = true;
      continue;
    }

    if (arg === '--https') {
      options.https = true;
      continue;
    }

    if (arg === '--host') {
      const value = args[i + 1];
      if (!value || value.startsWith('-')) {
        options.errors.push('--host requires an IPv4 address value');
      } else if (!isValidHostOverride(value)) {
        options.errors.push(`Invalid --host IPv4 address: ${value}`);
        i += 1;
      } else {
        options.host = value;
        i += 1;
      }
      continue;
    }

    if (arg.startsWith('--host=')) {
      const value = arg.slice('--host='.length);
      if (!value) {
        options.errors.push('--host requires an IPv4 address value');
      } else if (!isValidHostOverride(value)) {
        options.errors.push(`Invalid --host IPv4 address: ${value}`);
      } else {
        options.host = value;
      }
      continue;
    }

    if (arg === '--path' || arg === '-p') {
      const value = args[i + 1];
      if (!value || value.startsWith('-')) {
        options.errors.push(`${arg} requires a route path value`);
      } else {
        options.path = value;
        i += 1;
      }
      continue;
    }

    if (arg.startsWith('--path=')) {
      const value = arg.slice('--path='.length);
      if (!value) options.errors.push('--path requires a route path value');
      else options.path = value;
      continue;
    }

    if (arg.startsWith('-') && arg !== '-') {
      options.errors.push(`Unknown option: ${arg}`);
      continue;
    }

    // Positional port
    if (options.port != null) {
      options.errors.push(`Unexpected argument: ${arg}`);
      continue;
    }

    const port = Number(arg);
    if (!/^\d+$/.test(arg) || !Number.isInteger(port) || port < 1 || port > 65535) {
      options.errors.push(`Invalid port: ${arg}`);
      continue;
    }

    options.port = port;
  }

  return options;
}

/**
 * @returns {string}
 */
function getHelpText() {
  return `localhost-qr - scan your LAN URL from a terminal QR code

Usage:
  npx github:FunkyBeatz/localhost-qr [port] [options]

Arguments:
  [port]              Local dev server port (e.g. 3000).
                      If omitted, common listening ports are auto-detected.

Options:
  -p, --path <route>  Append a route path (e.g. /dashboard)
  --https             Use https:// instead of http://
  --host <ip>         Override auto-detected LAN IPv4 address
  -h, --help          Show this help
  -v, --version       Show version

Examples:
  npx github:FunkyBeatz/localhost-qr 3000
  npx github:FunkyBeatz/localhost-qr 5173 --path /dashboard
  npx github:FunkyBeatz/localhost-qr --https --host 192.168.1.42 3000
  npx github:FunkyBeatz/localhost-qr

Notes:
  Phone and computer must be on the same Wi-Fi.
  If the page is unreachable, bind your dev server to 0.0.0.0
  (e.g. vite --host, next dev -H 0.0.0.0).
`;
}

module.exports = {
  parseArgs,
  getHelpText,
  isValidHostOverride,
};
