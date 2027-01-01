'use strict';

const path = require('path');
const readline = require('readline');
const { parseArgs, getHelpText } = require('./args');
const { detectLanAddress } = require('./lan');
const { detectListeningPorts, pickPortNonInteractive } = require('./ports');
const { buildUrl } = require('./url');
const { renderQr, formatOutput } = require('./qr');

/**
 * @returns {string}
 */
function getVersion() {
  const pkg = require(path.join(__dirname, '..', 'package.json'));
  return pkg.version || '0.0.0';
}

/**
 * @param {NodeJS.WriteStream} stream
 * @returns {boolean}
 */
function canPrompt(stream) {
  return Boolean(stream && stream.isTTY);
}

/**
 * Ask the user to pick a port when multiple are found.
 * @param {number[]} ports
 * @param {{ input?: NodeJS.ReadableStream, output?: NodeJS.WritableStream }} [io]
 * @returns {Promise<number | null>}
 */
async function promptForPort(ports, io = {}) {
  const input = io.input || process.stdin;
  const output = io.output || process.stderr;

  if (!ports || ports.length === 0) return null;
  if (!canPrompt(input) || !canPrompt(output)) {
    return null;
  }

  output.write('Multiple local dev ports detected:\n');
  ports.forEach((port, index) => {
    output.write(`  ${index + 1}) ${port}\n`);
  });
  output.write(`Choose 1-${ports.length} (or press Enter for ${ports[0]}): `);

  const rl = readline.createInterface({ input, output, terminal: true });
  try {
    const answer = await new Promise((resolve) => {
      const onClose = () => resolve('');
      rl.once('close', onClose);
      rl.question('', (value) => {
        rl.removeListener('close', onClose);
        resolve(value == null ? '' : String(value).trim());
      });
    });

    if (!answer) return ports[0];

    const asIndex = Number(answer);
    if (Number.isInteger(asIndex) && asIndex >= 1 && asIndex <= ports.length) {
      return ports[asIndex - 1];
    }

    const asPort = Number(answer);
    if (ports.includes(asPort)) return asPort;

    output.write(`Could not parse selection; using ${ports[0]}.\n`);
    return ports[0];
  } catch (_error) {
    // Ctrl+C / broken pipe / unexpected readline failure → non-interactive fallback.
    return null;
  } finally {
    rl.close();
  }
}

/**
 * Resolve which port to use.
 * @param {import('./args').CliOptions} options
 * @param {{
 *   detectPorts?: typeof detectListeningPorts,
 *   prompt?: typeof promptForPort,
 *   stdout?: NodeJS.WritableStream,
 *   stderr?: NodeJS.WritableStream,
 *   stdin?: NodeJS.ReadableStream,
 * }} [deps]
 * @returns {Promise<number>}
 */
async function resolvePort(options, deps = {}) {
  if (options.port != null) return options.port;

  const detectPorts = deps.detectPorts || detectListeningPorts;
  const prompt = deps.prompt || promptForPort;
  const stderr = deps.stderr || process.stderr;

  const ports = await detectPorts();
  if (ports.length === 0) {
    throw new Error(
      'No port provided and no common local dev ports were detected.\n'
      + 'Usage: npx github:FunkyBeatz/localhost-qr <port>',
    );
  }

  if (ports.length === 1) {
    stderr.write(`Auto-detected port ${ports[0]}\n`);
    return ports[0];
  }

  const selected = await prompt(ports, {
    input: deps.stdin || process.stdin,
    output: stderr,
  });

  if (selected != null) {
    stderr.write(`Using port ${selected}\n`);
    return selected;
  }

  const fallback = pickPortNonInteractive(ports);
  stderr.write(
    `Multiple ports detected (${ports.join(', ')}); `
    + `non-interactive mode using ${fallback}.\n`,
  );
  return fallback;
}

/**
 * @param {string[]} argv
 * @param {{
 *   detectLan?: typeof detectLanAddress,
 *   detectPorts?: typeof detectListeningPorts,
 *   renderQr?: typeof renderQr,
 *   prompt?: typeof promptForPort,
 *   stdout?: NodeJS.WritableStream,
 *   stderr?: NodeJS.WritableStream,
 *   stdin?: NodeJS.ReadableStream,
 *   exit?: (code: number) => void,
 * }} [deps]
 * @returns {Promise<number>} exit code
 */
async function run(argv, deps = {}) {
  const stdout = deps.stdout || process.stdout;
  const stderr = deps.stderr || process.stderr;
  const options = parseArgs(argv);

  if (options.help) {
    stdout.write(`${getHelpText()}\n`);
    return 0;
  }

  if (options.version) {
    stdout.write(`${getVersion()}\n`);
    return 0;
  }

  if (options.errors.length > 0) {
    stderr.write(`${options.errors.join('\n')}\n\n${getHelpText()}\n`);
    return 1;
  }

  const port = await resolvePort(options, deps);
  const detectLan = deps.detectLan || detectLanAddress;
  const host = options.host || detectLan();

  if (!host) {
    throw new Error(
      'Could not detect a LAN IPv4 address. Pass one with --host <ip>.',
    );
  }

  const url = buildUrl({
    host,
    port,
    path: options.path,
    https: options.https,
  });

  const render = deps.renderQr || renderQr;
  const qr = await render(url);
  stdout.write(formatOutput({ url, qr }));
  return 0;
}

module.exports = {
  getVersion,
  promptForPort,
  resolvePort,
  run,
};
