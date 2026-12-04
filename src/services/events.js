// Tiny pub/sub for Server-Sent Events.
const { EventEmitter } = require('events');
const bus = new EventEmitter();
bus.setMaxListeners(200);
module.exports = bus;
