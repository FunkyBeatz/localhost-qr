'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { Writable, Readable } = require('stream');
const { run, resolvePort, getVersion } = require('../src/cli');

function collectStream() {
  let data = '';
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      data += String(chunk);
      callback();
    },
  });
  return {
    stream,
    text: () => data,
  };
}

describe('cli helpers', () => {
  it('reads version from package.json', () => {
    assert.match(getVersion(), /^\d+\.\d+\.\d+/);
  });

  it('resolvePort uses explicit port', async () => {
    const port = await resolvePort({ port: 4000 }, {
      detectPorts: async () => [3000],
    });
    assert.equal(port, 4000);
  });

  it('resolvePort auto-selects a single detected port', async () => {
    const stderr = collectStream();
    const port = await resolvePort({ port: null }, {
      detectPorts: async () => [5173],
      stderr: stderr.stream,
    });
    assert.equal(port, 5173);
    assert.match(stderr.text(), /Auto-detected port 5173/);
  });

  it('resolvePort falls back non-interactively when many ports exist', async () => {
    const stderr = collectStream();
    const stdin = new Readable({ read() { this.push(null); } });
    stdin.isTTY = false;

    const port = await resolvePort({ port: null }, {
      detectPorts: async () => [3000, 5173],
      stderr: stderr.stream,
      stdin,
      prompt: async () => null,
    });

    assert.equal(port, 3000);
    assert.match(stderr.text(), /non-interactive mode using 3000/);
  });
});

describe('run', () => {
  it('prints help and version', async () => {
    const helpOut = collectStream();
    const helpCode = await run(['--help'], { stdout: helpOut.stream });
    assert.equal(helpCode, 0);
    assert.match(helpOut.text(), /Usage:/);

    const versionOut = collectStream();
    const versionCode = await run(['-v'], { stdout: versionOut.stream });
    assert.equal(versionCode, 0);
    assert.match(versionOut.text(), /^\d+\.\d+\.\d+/);
  });

  it('prints QR output for host/path/https options', async () => {
    const stdout = collectStream();
    const stderr = collectStream();

    const code = await run(
      ['3000', '--path', '/dashboard', '--https', '--host', '192.168.1.42'],
      {
        stdout: stdout.stream,
        stderr: stderr.stream,
        renderQr: async (text) => `QR(${text})`,
      },
    );

    assert.equal(code, 0);
    const text = stdout.text();
    assert.match(text, /https:\/\/192\.168\.1\.42:3000\/dashboard/);
    assert.match(text, /QR\(https:\/\/192\.168\.1\.42:3000\/dashboard\)/);
    assert.match(text, /Same Wi-Fi required/);
  });

  it('uses auto-detected LAN IP when --host is omitted', async () => {
    const stdout = collectStream();
    const code = await run(['8080'], {
      stdout: stdout.stream,
      detectLan: () => '10.0.0.9',
      renderQr: async () => 'QR',
    });
    assert.equal(code, 0);
    assert.match(stdout.text(), /http:\/\/10\.0\.0\.9:8080/);
  });

  it('returns error exit code for invalid args', async () => {
    const stdout = collectStream();
    const stderr = collectStream();
    const code = await run(['--host'], {
      stdout: stdout.stream,
      stderr: stderr.stream,
    });
    assert.equal(code, 1);
    assert.match(stderr.text(), /--host requires/);
  });

  it('rejects invalid --host override before rendering', async () => {
    const stderr = collectStream();
    const code = await run(['3000', '--host', 'localhost'], {
      stdout: collectStream().stream,
      stderr: stderr.stream,
      renderQr: async () => 'QR',
    });
    assert.equal(code, 1);
    assert.match(stderr.text(), /Invalid --host/);
  });

  it('bin process exits non-zero for invalid args', () => {
    const { spawnSync } = require('child_process');
    const path = require('path');
    const result = spawnSync(
      process.execPath,
      [path.join(__dirname, '..', 'bin', 'localhost-qr.js'), '--host', 'localhost'],
      { encoding: 'utf8' },
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Invalid --host/);
  });

  it('errors clearly when no ports are detected', async () => {
    await assert.rejects(
      () => run([], {
        stdout: collectStream().stream,
        stderr: collectStream().stream,
        detectPorts: async () => [],
        detectLan: () => '192.168.1.1',
      }),
      /No port provided/,
    );
  });
});
