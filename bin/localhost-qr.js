#!/usr/bin/env node
'use strict';

const { run } = require('../src/cli');

run(process.argv.slice(2))
  .then((code) => {
    process.exitCode = typeof code === 'number' ? code : 0;
  })
  .catch((error) => {
    const message = error && error.message ? error.message : String(error);
    console.error(`Error: ${message}`);
    process.exitCode = 1;
  });
