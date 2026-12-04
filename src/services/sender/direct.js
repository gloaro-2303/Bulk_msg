const config = require('../../config');
const { graph } = require('../meta');

module.exports = {
  name: 'direct',
  async sendTemplate({ to, templateName, languageCode, variables }) {
    const components = variables && variables.length
      ? [{ type: 'body', parameters: variables.map((text) => ({ type: 'text', text: String(text) })) }]
      : [];
    const json = await graph(`/${config.meta.phoneNumberId}/messages`, {
      method: 'POST',
      body: {
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: { name: templateName, language: { code: languageCode }, components },
      },
    });
    return { messageId: json.messages?.[0]?.id };
  },
  async sendText({ to, text }) {
    const json = await graph(`/${config.meta.phoneNumberId}/messages`, {
      method: 'POST',
      body: { messaging_product: 'whatsapp', to, type: 'text', text: { body: text } },
    });
    return { messageId: json.messages?.[0]?.id };
  },
};
