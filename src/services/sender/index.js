// One sender interface, three adapters: mock | direct | n8n.
// Each adapter implements:
//   sendTemplate({ campaignId, to, templateName, languageCode, variables }) -> { messageId }
//   sendText({ to, text }) -> { messageId }
// Errors are thrown as SendError with .transient for retryable failures.
const settings = require('../settings');

const adapters = {
  mock: require('./mock'),
  direct: require('./direct'),
  n8n: require('./n8n'),
};

function mode() {
  const m = settings.get('send_mode');
  return adapters[m] ? m : 'mock';
}
function getSender() {
  return adapters[mode()];
}
module.exports = { getSender, mode, MODES: Object.keys(adapters) };
