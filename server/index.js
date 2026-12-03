const http = require('http');
const fs = require('fs');
const path = require('path');
const {Server} = require('socket.io');

const PORT = 47830;
const HOST = '0.0.0.0';
const MAIL_PATH = path.join(__dirname, 'mail.json');
const MAX_TEXT = 2000;

const clients = new Map();
let mail = loadMail();

function loadMail() {
  try {
    const parsed = JSON.parse(fs.readFileSync(MAIL_PATH, 'utf8'));
    return Array.isArray(parsed) ? parsed.filter(isChat) : [];
  } catch {
    return [];
  }
}

function saveMail() {
  fs.writeFileSync(MAIL_PATH, JSON.stringify(mail.slice(-500)));
}

function isChat(value) {
  return (
    value &&
    typeof value.msgId === 'string' &&
    typeof value.fromId === 'string' &&
    typeof value.toId === 'string' &&
    typeof value.text === 'string'
  );
}

function log(event, details) {
  const time = new Date().toLocaleString('ru-RU');
  const extra = details === undefined ? '' : ' ' + JSON.stringify(details);
  console.log(`[${time}] ${event}${extra}`);
}

function remoteOf(socket) {
  return socket.handshake?.address || socket.conn?.remoteAddress || '';
}

function peersFor(exceptId) {
  return Array.from(clients.values())
    .filter(client => client.id !== exceptId)
    .map(client => ({id: client.id, name: client.name, about: client.about || ''}));
}

function broadcastPeers() {
  clients.forEach(client => {
    client.socket.emit('peers', peersFor(client.id));
  });
}

function deliverQueued(client) {
  const mine = mail.filter(item => item.toId === client.id);
  mail = mail.filter(item => item.toId !== client.id);
  mine.forEach(item => {
    client.socket.emit('chat', {
      msgId: item.msgId,
      fromId: item.fromId,
      fromName: item.fromName,
      text: item.text,
      ts: item.ts,
    });
    log('очередь отдана', {
      to: client.name,
      from: item.fromName,
      msgId: item.msgId,
    });
  });
  if (mine.length > 0) {
    saveMail();
  }
}

function handleChat(sender, message) {
  if (!isChat(message) || message.fromId !== sender.id) {
    log('сообщение отклонено', {from: sender.name, reason: 'неверный пакет'});
    return;
  }
  if (message.text.trim().length === 0 || message.text.length > MAX_TEXT) {
    log('сообщение отклонено', {from: sender.name, reason: 'пустой или слишком длинный текст'});
    return;
  }
  const packet = {
    msgId: message.msgId,
    fromId: sender.id,
    fromName: sender.name,
    text: message.text,
    ts: typeof message.ts === 'number' ? message.ts : Date.now(),
  };
  const target = clients.get(message.toId);
  if (target) {
    target.socket.emit('chat', packet);
    log('сообщение доставлено', {
      from: sender.name,
      to: target.name,
      text: message.text.slice(0, 80),
    });
  } else if (!mail.some(item => item.msgId === message.msgId)) {
    mail.push({...packet, toId: message.toId});
    saveMail();
    log('сообщение в очереди', {
      from: sender.name,
      toId: message.toId,
      text: message.text.slice(0, 80),
    });
  }
  sender.socket.emit('ack', {msgId: message.msgId});
}

const httpServer = http.createServer((request, response) => {
  const url = request.url || '/';
  if (url.startsWith('/socket.io')) {
    return;
  }
  log('http', {method: request.method, url, from: request.socket.remoteAddress});
  response.writeHead(200, {'Content-Type': 'text/plain; charset=utf-8'});
  response.end('Sunrise chat server\n');
});

const io = new Server(httpServer, {cors: {origin: '*'}});

io.engine.on('connection_error', error => {
  log('ошибка соединения', {code: error.code, message: error.message, context: error.context});
});

io.on('connection', socket => {
  log('сокет открыт', {ip: remoteOf(socket), sid: socket.id});
  const client = {socket, id: '', name: '', about: ''};

  socket.on('hello', message => {
    if (!message || typeof message.id !== 'string' || typeof message.name !== 'string') {
      log('hello отклонён', {ip: remoteOf(socket)});
      return;
    }
    if (client.id && clients.get(client.id)?.socket === socket) {
      clients.delete(client.id);
    }
    client.id = message.id.slice(0, 64);
    client.name = message.name.trim().slice(0, 32) || 'Собеседник';
    client.about = typeof message.about === 'string' ? message.about.trim().slice(0, 80) : '';
    const previous = clients.get(client.id);
    if (previous && previous.socket !== socket) {
      previous.socket.disconnect(true);
    }
    clients.set(client.id, client);
    log('вошёл', {name: client.name, id: client.id, ip: remoteOf(socket), online: clients.size});
    socket.emit('ready');
    broadcastPeers();
    deliverQueued(client);
  });

  socket.on('profile', message => {
    if (!client.id || !message) {
      return;
    }
    if (typeof message.name === 'string' && message.name.trim()) {
      client.name = message.name.trim().slice(0, 32);
    }
    if (typeof message.about === 'string') {
      client.about = message.about.trim().slice(0, 80);
    }
    log('профиль', {name: client.name, about: client.about});
    broadcastPeers();
  });

  socket.on('chat', message => {
    if (client.id) {
      handleChat(client, message);
    }
  });

  socket.on('disconnect', reason => {
    if (client.id && clients.get(client.id)?.socket === socket) {
      clients.delete(client.id);
      log('вышел', {name: client.name, reason, online: clients.size});
      broadcastPeers();
    } else {
      log('сокет закрыт', {ip: remoteOf(socket), reason, name: client.name || ''});
    }
  });
});

httpServer.listen(PORT, HOST, () => {
  log('сервер слушает', {host: HOST, port: PORT});
});
