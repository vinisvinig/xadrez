// Conexão entre os aparelhos: servidores MQTT públicos servem de "correio".
// Tudo é cifrado com uma chave tirada do código da partida.
import mqtt from 'mqtt';

const BROKERS = __BROKERS__;
const enc = new TextEncoder(), dec = new TextDecoder();

async function derive(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('xadrez-dos-primos-v2'), iterations: 150000 }, base, 384));
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const topic = 'xdzprimos/' + [...bits.slice(32)].map(b => b.toString(16).padStart(2, '0')).join('');
  return { key, topic };
}

export class Room {
  constructor(code, { onState, onEvent, onStatus, getState }) {
    Object.assign(this, { code, onState, onEvent, onStatus, getState });
    this.sid = Math.random().toString(36).slice(2);
    this.clients = [];
    this.closed = false;
    this.onVisible = () => {
      if (document.visibilityState !== 'visible') { this.hiddenAt = Date.now(); return; }
      // O celular mata a conexão em segundo plano sem avisar a página: ao voltar, abre outra.
      if (this.hiddenAt && Date.now() - this.hiddenAt > 2000) this.connect(); else this.event({ k: 'hello' });
      this.hiddenAt = 0;
    };
    this.onNet = () => this.connect();
  }
  async open() {
    const { key, topic } = await derive(this.code);
    if (this.closed) return;
    this.key = key; this.topic = topic;
    document.addEventListener('visibilitychange', this.onVisible);
    addEventListener('online', this.onNet);
    this.connect();
  }
  connect() {
    if (this.closed || !this.key) return;
    const topic = this.topic;
    this.clients.forEach(c => c.end(true));
    this.clients = [];
    this.status();
    for (const url of BROKERS) {
      const c = mqtt.connect(url, {
        protocolVersion: 5, clientId: 'xdz_' + this.sid + Math.random().toString(36).slice(2, 6),
        clean: true, keepalive: 15, reconnectPeriod: 1500, connectTimeout: 8000,
      });
      this.clients.push(c);
      c.on('connect', () => {
        c.subscribe([topic + '/s', topic + '/e'], { qos: 1, nl: true }, () => {
          this.event({ k: 'hello' }, c);
          // espera o estado guardado chegar antes de mandar o nosso, pra não apagar um mais novo
          setTimeout(() => { if (!this.closed && this.getState()) this.publish(c); }, 1200);
        });
        this.status();
      });
      c.on('close', () => this.status());
      c.on('error', () => this.status());
      c.on('message', (t, payload) => this.receive(t, payload));
    }
  }
  status() { if (!this.closed) this.onStatus(this.clients.some(c => c.connected)); }
  async receive(t, payload) {
    let m;
    try {
      const u = new Uint8Array(payload);
      m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, this.key, u.slice(12))));
    } catch { return; }
    if (this.closed || !m || m.sid === this.sid) return;
    if (t.endsWith('/s')) this.onState(m.d); else this.onEvent(m.d);
  }
  async seal(d) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, enc.encode(JSON.stringify({ sid: this.sid, d }))));
    const out = new Uint8Array(12 + c.length);
    out.set(iv); out.set(c, 12);
    return out;
  }
  async send(suffix, d, opts, only) {
    if (!this.key || this.closed) return;
    const body = await this.seal(d);
    if (this.closed) return;
    for (const c of only ? [only] : this.clients) if (c.connected) c.publish(this.topic + suffix, body, opts);
  }
  publish(only) {
    return this.send('/s', this.getState(), { qos: 1, retain: true, properties: { messageExpiryInterval: 7 * 86400 } }, only);
  }
  event(d, only) { return this.send('/e', d, { qos: 0 }, only); }
  close() {
    this.closed = true;
    document.removeEventListener('visibilitychange', this.onVisible);
    removeEventListener('online', this.onNet);
    this.clients.forEach(c => c.end(true));
  }
}
