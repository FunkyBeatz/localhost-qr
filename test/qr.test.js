'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { renderQr, formatOutput } = require('../src/qr');

describe('renderQr', () => {
  it('renders a UTF-8 QR string for a LAN URL', async () => {
    const qr = await renderQr('http://192.168.1.42:3000');
    assert.equal(typeof qr, 'string');
    assert.ok(qr.length > 20);
    // Block / shade characters commonly used by terminal QR renderers.
    assert.match(qr, /[█▄▀\u2580\u2584\u2588\u2591\u2592\u2593 ]/);
    assert.equal(qr.endsWith('\n'), false);
  });

  it('rejects empty input', async () => {
    await assert.rejects(() => renderQr(''), /QR text is required/);
  });
});

describe('formatOutput', () => {
  it('includes URL, QR, and Wi-Fi / bind tips', () => {
    const output = formatOutput({
      url: 'http://192.168.1.42:3000/dashboard',
      qr: 'QR',
    });
    assert.match(output, /http:\/\/192\.168\.1\.42:3000\/dashboard/);
    assert.match(output, /Same Wi-Fi required/);
    assert.match(output, /0\.0\.0\.0/);
    assert.match(output, /^QR$/m);
  });
});
