'use strict';

const lan = require('./lan');
const ports = require('./ports');
const args = require('./args');
const url = require('./url');
const qr = require('./qr');
const cli = require('./cli');

module.exports = {
  ...lan,
  ...ports,
  ...args,
  ...url,
  ...qr,
  ...cli,
};
