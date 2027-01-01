'use strict';

const QRCode = require('qrcode');

/**
 * Render a compact UTF-8 QR code suitable for terminal scanning.
 * @param {string} text
 * @param {{ errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H' }} [options]
 * @returns {Promise<string>}
 */
async function renderQr(text, options = {}) {
  if (!text || typeof text !== 'string') {
    throw new Error('QR text is required');
  }

  // utf8 renderer packs two modules per row with ▀▄█ - compact and scannable.
  // Margin must be even: qrcode's utf8 renderer does margin/2 with Array().
  const qr = await QRCode.toString(text, {
    type: 'utf8',
    errorCorrectionLevel: options.errorCorrectionLevel || 'M',
    margin: 2,
  });

  return String(qr).replace(/\s+$/g, '');
}

/**
 * Build the human-facing CLI output block (QR + URL + tips).
 * @param {{ url: string, qr: string }} params
 * @returns {string}
 */
function formatOutput({ url, qr }) {
  const lines = [
    '',
    qr,
    '',
    url,
    '',
    'Same Wi-Fi required. If unreachable, bind the server to 0.0.0.0 / --host.',
    '',
  ];
  return lines.join('\n');
}

module.exports = {
  renderQr,
  formatOutput,
};
