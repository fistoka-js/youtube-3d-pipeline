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

// A temporary copy of the whole template folder (index.html, engine/, scenes/ ...). A test that changes the page writes
// its changed index.html into this copy, so the script files it loads are next to it. Returns the copy's folder.
const TEMPLATE_DIR = path.resolve(__dirname, '..', 'template');
function tmpTemplateCopy(prefix) {
  const dir = tmpDir(prefix);
  fs.cpSync(TEMPLATE_DIR, dir, { recursive: true });
  return dir;
}

module.exports = { tmpDir, tmpTemplateCopy };
