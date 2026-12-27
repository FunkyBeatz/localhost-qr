'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { normalizePath, buildUrl } = require('../src/url');

describe('normalizePath', () => {
  it('returns empty string for blank paths', () => {
    assert.equal(normalizePath(undefined), '');
    assert.equal(normalizePath(null), '');
    assert.equal(normalizePath(''), '');
    assert.equal(normalizePath('/'), '');
    assert.equal(normalizePath('   '), '');
  });

  it('ensures a single leading slash', () => {
    assert.equal(normalizePath('dashboard'), '/dashboard');
    assert.equal(normalizePath('/dashboard'), '/dashboard');
    assert.equal(normalizePath('///dashboard/settings'), '/dashboard/settings');
  });

  it('preserves query strings and hashes', () => {
    assert.equal(normalizePath('dashboard?x=1'), '/dashboard?x=1');
    assert.equal(normalizePath('/app#section'), '/app#section');
  });
});

describe('buildUrl', () => {
  it('builds http URL with host and port', () => {
    assert.equal(
      buildUrl({ host: '192.168.1.42', port: 3000 }),
      'http://192.168.1.42:3000',
    );
  });

  it('supports https and path', () => {
    assert.equal(
      buildUrl({
        host: '10.0.0.5',
        port: '5173',
        path: 'dashboard',
        https: true,
      }),
      'https://10.0.0.5:5173/dashboard',
    );
  });

  it('rejects invalid host/port', () => {
    assert.throws(() => buildUrl({ host: '', port: 3000 }), /host is required/);
    assert.throws(() => buildUrl({ host: '192.168.1.1', port: 0 }), /Invalid port/);
    assert.throws(() => buildUrl({ host: '192.168.1.1', port: 70000 }), /Invalid port/);
  });
});
