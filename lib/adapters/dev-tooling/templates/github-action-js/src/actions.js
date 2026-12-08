// پوشش سبک @actions/core: اگر نصب باشد از آن، وگرنه از متغیرهای محیط Actions.
const fs = require('node:fs');
let core = null;
try { core = require('@actions/core'); } catch (e) { core = null; }

function getInput(name) {
  if (core) return core.getInput(name);
  return process.env['INPUT_' + String(name).replace(/ /g, '_').toUpperCase()] || '';
}
function setOutput(name, value) {
  if (core) return core.setOutput(name, value);
  const file = process.env.GITHUB_OUTPUT;
  if (file) fs.appendFileSync(file, `${name}=${String(value)}\n`);
}
function setSecret(value) { if (core) core.setSecret(value); }
function info(message) { if (core) core.info(message); else console.log(message); }
function setFailed(message) { if (core) core.setFailed(message); else { console.error(message); process.exitCode = 1; } }
async function summary(text) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) fs.appendFileSync(file, String(text) + '\n');
}
module.exports = { getInput, setOutput, setSecret, info, setFailed, summary };
