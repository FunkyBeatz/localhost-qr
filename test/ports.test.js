'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  parseSsOutput,
  parseLsofOutput,
  parseNetstatOutput,
  rankListeningPorts,
  filterDevPorts,
  detectListeningPorts,
  pickPortNonInteractive,
  COMMON_DEV_PORTS,
} = require('../src/ports');

const SS_SAMPLE = `
State  Recv-Q Send-Q Local Address:Port Peer Address:Port
LISTEN 0      128          0.0.0.0:3000      0.0.0.0:*
LISTEN 0      128        127.0.0.1:5432      0.0.0.0:*
LISTEN 0      128             [::]:5173         [::]:*
LISTEN 0      128                *:8080            *:*
`;

const LSOF_SAMPLE = `
COMMAND   PID USER   FD   TYPE DEVICE SIZE/OFF NODE NAME
node    12345  me   22u  IPv4  12345      0t0  TCP *:3000 (LISTEN)
node    12346  me   23u  IPv6  12346      0t0  TCP [::1]:8080 (LISTEN)
node    12347  me   24u  IPv6  12347      0t0  TCP *:3000 (LISTEN)
postgres 99 me   5u  IPv4  99         0t0  TCP 127.0.0.1:5432 (LISTEN)
`;

const NETSTAT_WINDOWS_SAMPLE = `
Active Connections

  Proto  Local Address          Foreign Address        State           PID
  TCP    0.0.0.0:3000           0.0.0.0:0              LISTENING       4412
  TCP    127.0.0.1:5173         0.0.0.0:0              LISTENING       5521
  TCP    [::]:8080              [::]:0                 LISTENING       6611
  TCP    192.168.1.5:445        0.0.0.0:0              LISTENING       4
`;

const NETSTAT_LINUX_SAMPLE = `
Active Internet connections (only servers)
Proto Recv-Q Send-Q Local Address           Foreign Address         State
tcp        0      0 0.0.0.0:8000            0.0.0.0:*               LISTEN
tcp6       0      0 :::4200                 :::*                    LISTEN
`;

const NETSTAT_MACOS_SAMPLE = `
Active Internet connections (including servers)
Proto Recv-Q Send-Q  Local Address          Foreign Address        (state)
tcp4       0      0  *.3000                 *.*                    LISTEN
tcp6       0      0  *.5173                 *.*                    LISTEN
tcp4       0      0  127.0.0.1.5432         *.*                    LISTEN
tcp4       0      0  *.22                   *.*                    LISTEN
`;

describe('port output parsers', () => {
  it('parses Linux ss output including IPv6 and wildcard binds', () => {
    assert.deepEqual(
      parseSsOutput(SS_SAMPLE).sort((a, b) => a - b),
      [3000, 5173, 5432, 8080],
    );
  });

  it('parses macOS/Linux lsof output and dedupes IPv4+IPv6 same port', () => {
    assert.deepEqual(parseLsofOutput(LSOF_SAMPLE).sort((a, b) => a - b), [3000, 5432, 8080]);
  });

  it('parses Windows netstat output', () => {
    assert.deepEqual(
      parseNetstatOutput(NETSTAT_WINDOWS_SAMPLE).sort((a, b) => a - b),
      [445, 3000, 5173, 8080],
    );
  });

  it('parses Linux netstat output including :::port', () => {
    assert.deepEqual(
      parseNetstatOutput(NETSTAT_LINUX_SAMPLE).sort((a, b) => a - b),
      [4200, 8000],
    );
  });

  it('parses macOS netstat dotted endpoints (*.3000 / 127.0.0.1.5432)', () => {
    assert.deepEqual(
      parseNetstatOutput(NETSTAT_MACOS_SAMPLE).sort((a, b) => a - b),
      [22, 3000, 5173, 5432],
    );
  });
});

describe('port ranking and filtering', () => {
  it('prefers common dev ports in declared order', () => {
    assert.deepEqual(
      rankListeningPorts([8080, 3000, 5173, 22]),
      [3000, 5173, 8080, 22],
    );
  });

  it('filters to common local-dev ports', () => {
    assert.deepEqual(filterDevPorts([22, 3000, 5432, 5173, 445]), [3000, 5173]);
    assert.ok(COMMON_DEV_PORTS.includes(3000));
  });

  it('picks first ranked port non-interactively', () => {
    assert.equal(pickPortNonInteractive([5173, 3000]), 5173);
    assert.equal(pickPortNonInteractive([]), null);
  });
});

describe('detectListeningPorts', () => {
  it('uses Windows netstat and stays resilient', async () => {
    const calls = [];
    const execFile = async (command, args) => {
      calls.push([command, ...args]);
      if (command === 'netstat') {
        return { stdout: NETSTAT_WINDOWS_SAMPLE, stderr: '' };
      }
      throw Object.assign(new Error('not found'), { code: 'ENOENT' });
    };

    const ports = await detectListeningPorts({
      platform: 'win32',
      execFile,
    });

    assert.deepEqual(ports, [3000, 5173, 8080]);
    assert.ok(calls.some((c) => c[0] === 'netstat'));
  });

  it('parses macOS/Linux tool output and ignores missing binaries', async () => {
    const execFile = async (command) => {
      if (command === 'ss') {
        const err = new Error('missing');
        err.code = 'ENOENT';
        throw err;
      }
      if (command === 'lsof') {
        return { stdout: LSOF_SAMPLE, stderr: '' };
      }
      if (command === 'netstat') {
        return { stdout: '', stderr: '' };
      }
      throw new Error(`unexpected ${command}`);
    };

    const ports = await detectListeningPorts({
      platform: 'darwin',
      execFile,
    });

    assert.deepEqual(ports, [3000, 8080]);
  });

  it('falls back to macOS netstat dotted syntax when ss/lsof are missing', async () => {
    const execFile = async (command, args) => {
      if (command === 'netstat' && args.includes('-an')) {
        return { stdout: NETSTAT_MACOS_SAMPLE, stderr: '' };
      }
      const err = new Error('missing');
      err.code = 'ENOENT';
      throw err;
    };

    const ports = await detectListeningPorts({
      platform: 'darwin',
      execFile,
    });

    assert.deepEqual(ports, [3000, 5173]);
  });

  it('returns an empty list when all OS commands fail', async () => {
    const execFile = async () => {
      const err = new Error('missing');
      err.code = 'ENOENT';
      throw err;
    };

    const ports = await detectListeningPorts({
      platform: 'linux',
      execFile,
    });

    assert.deepEqual(ports, []);
  });
});
