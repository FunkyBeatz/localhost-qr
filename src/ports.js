'use strict';

const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

/** Common local development server ports, ordered by preference. */
const COMMON_DEV_PORTS = [
  3000, 3001, 3002, 5173, 5174, 4173, 8080, 8000, 4200, 5000, 5001,
  4000, 4321, 1234, 8888, 9000, 9464, 24678,
];

/**
 * @param {unknown} value
 * @returns {number | null}
 */
function toPort(value) {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  return port;
}

/**
 * Parse `ss -ltnH` / `ss -ltn` style output.
 * @param {string} output
 * @returns {number[]}
 */
function parseSsOutput(output) {
  const ports = new Set();
  const lines = String(output || '').split(/\r?\n/);

  for (const line of lines) {
    // Local Address:Port is usually column 4
    // LISTEN 0 128 0.0.0.0:3000 0.0.0.0:*
    // LISTEN 0 128 [::]:5173 [::]:*
    // LISTEN 0 128 *:8080 *:*
    const match = line.match(
      /(?:\*|localhost|\[[^\]]+\]|\d{1,3}(?:\.\d{1,3}){3}|::):(\d{1,5})\b/i,
    );
    if (!match) continue;
    const port = toPort(match[1]);
    if (port != null) ports.add(port);
  }

  return [...ports];
}

/**
 * Parse `lsof -nP -iTCP -sTCP:LISTEN` output.
 * @param {string} output
 * @returns {number[]}
 */
function parseLsofOutput(output) {
  const ports = new Set();
  const lines = String(output || '').split(/\r?\n/);

  for (const line of lines) {
    // node 12345 user 22u IPv4 ... TCP *:3000 (LISTEN)
    // node 12345 user 22u IPv6 ... TCP [::1]:5173 (LISTEN)
    const match = line.match(/TCP\s+\S*:(\d+)\s+\(LISTEN\)/i);
    if (!match) continue;
    const port = toPort(match[1]);
    if (port != null) ports.add(port);
  }

  return [...ports];
}

/**
 * Parse `netstat -ano` (Windows) or `netstat -ltn` / `-an` / macOS style output.
 * Supports colon and macOS dotted local endpoints:
 *   TCP 0.0.0.0:3000 ... LISTENING
 *   tcp 0 0 0.0.0.0:8080 0.0.0.0:* LISTEN
 *   tcp4 0 0 *.3000 *.* LISTEN
 *   tcp4 0 0 127.0.0.1.5432 *.* LISTEN
 *   TCP [::]:5173 [::]:0 LISTENING
 * @param {string} output
 * @returns {number[]}
 */
function parseNetstatOutput(output) {
  const ports = new Set();
  const lines = String(output || '').split(/\r?\n/);

  for (const line of lines) {
    if (!/LISTEN/i.test(line)) continue;

    // Drop the protocol token, then take the first local host[.:]port endpoint.
    const withoutProto = line.replace(/^\s*(?:TCP|UDP|tcp\d*|udp\d*)\s+/i, '');
    const match = withoutProto.match(
      /(?:\*|localhost|\[[^\]]+\]|\d{1,3}(?:\.\d{1,3}){3}|::)[:.](\d{1,5})\b/i,
    );
    if (!match) continue;
    const port = toPort(match[1]);
    if (port != null) ports.add(port);
  }

  return [...ports];
}

/**
 * Prefer common dev ports first, then ascending numeric order.
 * @param {Iterable<number>} ports
 * @param {number[]} [preferred=COMMON_DEV_PORTS]
 * @returns {number[]}
 */
function rankListeningPorts(ports, preferred = COMMON_DEV_PORTS) {
  const unique = [...new Set([...ports].map(toPort).filter((p) => p != null))];
  const preferredIndex = new Map(preferred.map((port, index) => [port, index]));

  return unique.sort((a, b) => {
    const aPref = preferredIndex.has(a) ? preferredIndex.get(a) : Number.POSITIVE_INFINITY;
    const bPref = preferredIndex.has(b) ? preferredIndex.get(b) : Number.POSITIVE_INFINITY;
    if (aPref !== bPref) return aPref - bPref;
    return a - b;
  });
}

/**
 * Filter to common / likely local-dev listening ports.
 * @param {Iterable<number>} ports
 * @param {number[]} [preferred=COMMON_DEV_PORTS]
 * @returns {number[]}
 */
function filterDevPorts(ports, preferred = COMMON_DEV_PORTS) {
  const preferredSet = new Set(preferred);
  return rankListeningPorts(
    [...ports].filter((port) => preferredSet.has(port)),
    preferred,
  );
}

/**
 * @param {string} command
 * @param {string[]} args
 * @param {{ execFile?: typeof execFileAsync }} [deps]
 * @returns {Promise<string>}
 */
async function runCommand(command, args, deps = {}) {
  const run = deps.execFile || execFileAsync;
  try {
    const { stdout, stderr } = await run(command, args, {
      windowsHide: true,
      maxBuffer: 1024 * 1024,
      timeout: 5000,
    });
    return `${stdout || ''}\n${stderr || ''}`;
  } catch (error) {
    // Missing binary or non-zero exit with partial output — stay graceful.
    if (error && typeof error === 'object') {
      const stdout = 'stdout' in error ? error.stdout : '';
      const stderr = 'stderr' in error ? error.stderr : '';
      if (stdout || stderr) return `${stdout || ''}\n${stderr || ''}`;
    }
    return '';
  }
}

/**
 * Detect listening TCP ports cross-platform without crashing on missing tools.
 * @param {{
 *   platform?: NodeJS.Platform,
 *   execFile?: typeof execFileAsync,
 *   preferredPorts?: number[],
 * }} [options]
 * @returns {Promise<number[]>}
 */
async function detectListeningPorts(options = {}) {
  const platform = options.platform || process.platform;
  const preferredPorts = options.preferredPorts || COMMON_DEV_PORTS;
  const deps = { execFile: options.execFile };
  /** @type {Set<number>} */
  const found = new Set();

  if (platform === 'win32') {
    const netstat = await runCommand('netstat', ['-ano'], deps);
    for (const port of parseNetstatOutput(netstat)) found.add(port);
  } else {
    const ss = await runCommand('ss', ['-ltnH'], deps);
    for (const port of parseSsOutput(ss)) found.add(port);

    if (found.size === 0) {
      const ssAlt = await runCommand('ss', ['-ltn'], deps);
      for (const port of parseSsOutput(ssAlt)) found.add(port);
    }

    const lsof = await runCommand('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN'], deps);
    for (const port of parseLsofOutput(lsof)) found.add(port);

    if (found.size === 0) {
      const netstat = await runCommand('netstat', ['-ltn'], deps);
      for (const port of parseNetstatOutput(netstat)) found.add(port);
    }

    if (found.size === 0) {
      const netstatAn = await runCommand('netstat', ['-an'], deps);
      for (const port of parseNetstatOutput(netstatAn)) found.add(port);
    }
  }

  return filterDevPorts(found, preferredPorts);
}

/**
 * Choose a port for non-interactive use when multiple candidates exist.
 * @param {number[]} ports
 * @returns {number | null}
 */
function pickPortNonInteractive(ports) {
  if (!ports || ports.length === 0) return null;
  return ports[0];
}

module.exports = {
  COMMON_DEV_PORTS,
  toPort,
  parseSsOutput,
  parseLsofOutput,
  parseNetstatOutput,
  rankListeningPorts,
  filterDevPorts,
  detectListeningPorts,
  pickPortNonInteractive,
};
