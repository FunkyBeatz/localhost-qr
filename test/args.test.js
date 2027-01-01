'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { parseArgs, getHelpText, isValidHostOverride } = require('../src/args');

describe('parseArgs', () => {
  it('parses positional port', () => {
    const options = parseArgs(['3000']);
    assert.equal(options.port, 3000);
    assert.equal(options.https, false);
    assert.equal(options.host, null);
    assert.equal(options.path, null);
    assert.deepEqual(options.errors, []);
  });

  it('parses --path / -p, --https, --host', () => {
    const options = parseArgs([
      '5173',
      '--path',
      '/dashboard',
      '--https',
      '--host',
      '192.168.1.42',
    ]);
    assert.equal(options.port, 5173);
    assert.equal(options.path, '/dashboard');
    assert.equal(options.https, true);
    assert.equal(options.host, '192.168.1.42');
  });

  it('parses -p and equals-form flags', () => {
    const options = parseArgs(['8080', '-p', 'admin', '--host=10.0.0.2']);
    assert.equal(options.port, 8080);
    assert.equal(options.path, 'admin');
    assert.equal(options.host, '10.0.0.2');
  });

  it('parses help and version flags', () => {
    assert.equal(parseArgs(['--help']).help, true);
    assert.equal(parseArgs(['-h']).help, true);
    assert.equal(parseArgs(['--version']).version, true);
    assert.equal(parseArgs(['-v']).version, true);
  });

  it('records errors for invalid port and unknown flags', () => {
    assert.ok(parseArgs(['0']).errors[0].includes('Invalid port'));
    assert.ok(parseArgs(['65536']).errors[0].includes('Invalid port'));
    assert.ok(parseArgs(['3000abc']).errors[0].includes('Invalid port'));
    assert.ok(parseArgs(['-1']).errors[0].includes('Unknown option'));
    assert.ok(parseArgs(['99999']).errors[0].includes('Invalid port'));
    assert.ok(parseArgs(['nope']).errors[0].includes('Invalid port'));
    assert.ok(parseArgs(['--wat']).errors[0].includes('Unknown option'));
    assert.ok(parseArgs(['--host']).errors[0].includes('--host requires'));
    assert.ok(parseArgs(['-p']).errors[0].includes('requires a route path'));
    assert.ok(parseArgs(['--path', '--https']).errors[0].includes('requires a route path'));
  });

  it('rejects invalid --host values', () => {
    assert.ok(parseArgs(['--host', 'localhost']).errors[0].includes('Invalid --host'));
    assert.ok(parseArgs(['--host', '999.1.1.1']).errors[0].includes('Invalid --host'));
    assert.ok(parseArgs(['--host=not-an-ip']).errors[0].includes('Invalid --host'));
    assert.ok(parseArgs(['--host', '192.168.1']).errors[0].includes('Invalid --host'));
  });

  it('allows omitting port for auto-detection', () => {
    const options = parseArgs(['--https']);
    assert.equal(options.port, null);
    assert.equal(options.https, true);
    assert.deepEqual(options.errors, []);
  });
});

describe('isValidHostOverride', () => {
  it('accepts dotted IPv4 with valid octets', () => {
    assert.equal(isValidHostOverride('192.168.1.42'), true);
    assert.equal(isValidHostOverride('10.0.0.1'), true);
    assert.equal(isValidHostOverride('0.0.0.0'), true);
  });

  it('rejects non-IPv4 hosts', () => {
    assert.equal(isValidHostOverride('localhost'), false);
    assert.equal(isValidHostOverride('example.com'), false);
    assert.equal(isValidHostOverride('::1'), false);
    assert.equal(isValidHostOverride('256.0.0.1'), false);
    assert.equal(isValidHostOverride('01.2.3.4'), false);
  });
});

describe('getHelpText', () => {
  it('mentions usage and key flags', () => {
    const help = getHelpText();
    assert.match(help, /npx github:FunkyBeatz\/localhost-qr/);
    assert.match(help, /--path/);
    assert.match(help, /--https/);
    assert.match(help, /--host/);
    assert.match(help, /0\.0\.0\.0/);
  });
});
