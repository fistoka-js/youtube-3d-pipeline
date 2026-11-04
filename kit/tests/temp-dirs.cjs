// Temporary folders for the tests. tmpDir(prefix) makes a new empty folder under the OS temp folder and remembers it.
// The after() hook below removes every folder made this way when the test file finishes. It runs whether the tests passed
// or failed, so a failing test does not leave folders behind. Folders are named with the prefix passed in (all start "kit-").
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { after } = require('node:test');

const made = [];

function tmpDir(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  made.push(dir);
  return dir;
}

after(() => {
  // maxRetries: Windows can hold a file for a moment after a child process has exited.
  for (const dir of made.splice(0)) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

module.exports = { tmpDir };
