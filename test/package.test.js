'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');

describe('package metadata and boundaries', () => {
  it('configures npx bin, engines, license, and FunkyBeatz authorship', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    assert.equal(pkg.name, 'localhost-qr');
    assert.equal(pkg.author, 'FunkyBeatz');
    assert.equal(pkg.license, 'MIT');
    assert.equal(pkg.bin['localhost-qr'], 'bin/localhost-qr.js');
    assert.equal(pkg.engines.node, '>=18');
    assert.deepEqual(pkg.files, ['bin', 'src', 'LICENSE', 'README.md']);
    assert.match(pkg.repository.url, /FunkyBeatz\/localhost-qr/);
    assert.equal(typeof pkg.dependencies.qrcode, 'string');
    assert.equal(pkg.devDependencies, undefined);
  });

  it('keeps the FunkyBeatz byline in package.json, LICENSE, and README.md', () => {
    for (const relative of ['package.json', 'LICENSE', 'README.md']) {
      const text = fs.readFileSync(path.join(root, relative), 'utf8');
      assert.match(text, /FunkyBeatz/);
    }

    const license = fs.readFileSync(path.join(root, 'LICENSE'), 'utf8');
    assert.match(license, /Copyright \(c\) 2026-2027 FunkyBeatz/);

    const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
    assert.match(readme, /npx github:FunkyBeatz\/localhost-qr/);
    assert.doesNotMatch(readme, /npmjs\.com/);
  });

  it('npm pack includes only intended published files', () => {
    const result = spawnSync('npm', ['pack', '--dry-run', '--json'], {
      cwd: root,
      encoding: 'utf8',
      shell: process.platform === 'win32',
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);

    const payload = JSON.parse(result.stdout);
    const files = payload[0].files.map((entry) => entry.path).sort();

    assert.deepEqual(files, [
      'LICENSE',
      'README.md',
      'bin/localhost-qr.js',
      'package.json',
      'src/args.js',
      'src/cli.js',
      'src/index.js',
      'src/lan.js',
      'src/ports.js',
      'src/qr.js',
      'src/url.js',
    ]);

    assert.ok(!files.some((file) => file.startsWith('test/')));
    assert.ok(!files.some((file) => file.startsWith('scripts/')));
    assert.ok(!files.includes('package-lock.json'));
  });

  it('bin entry is executable and has a node shebang', () => {
    const binPath = path.join(root, 'bin', 'localhost-qr.js');
    // Accept LF or CRLF - Windows checkouts may normalize line endings.
    const contents = fs.readFileSync(binPath, 'utf8');
    assert.match(contents, /^#!\/usr\/bin\/env node\r?\n/);
    assert.match('#!/usr/bin/env node\r\nrest', /^#!\/usr\/bin\/env node\r?\n/);

    if (process.platform !== 'win32') {
      const mode = fs.statSync(binPath).mode;
      assert.ok(mode & 0o111, 'bin/localhost-qr.js should be executable');
    }
  });
});
