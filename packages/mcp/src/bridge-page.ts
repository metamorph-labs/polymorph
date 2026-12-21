/**
 * The page the bridge serves: the small window Studio opens to reach the designer's agent.
 *
 * Studio is a page on a public site, and a page there cannot reach a server on the designer's
 * computer in every browser: WebKit refuses it, and Chromium asks the person first. A window
 * whose page this computer serves can: it reaches its own server with `fetch`, and Studio with
 * `postMessage`. So the window relays, and holds no state of its own beyond the connection.
 *
 * What it checks, in the order a message meets it:
 * - It takes a message only from the window that opened it (`event.source === opener`), and only
 *   when that window's origin is one of Studio's (`origins`, from `STUDIO_ORIGINS`).
 * - It announces itself to each of Studio's origins and to no other: `postMessage` with a target
 *   origin delivers nothing to a window of another origin, so a page that is not Studio learns
 *   nothing from it.
 * - Once connected, it takes messages from that one origin, and sends only to it.
 * - It sends the code Studio gives it to its server, which compares it with the code it gave the
 *   agent. The window never sees the agent's code, and keeps only the token the server answers.
 *
 * The script is written as text and sent inline under a nonce, so the page loads nothing else and
 * a content security policy of `default-src 'none'` holds it. It is plain ES2017, for every
 * browser Studio supports. The page wears no theme: it is not Studio, and it uses the browser's
 * own font and colours, light or dark as the system is.
 */

/**
 * What the page is given: who it connects to Studio, the origins it takes messages from, and the
 * protocol it speaks, which it announces so Studio can tell an agent on another release.
 */
export interface BridgePageOptions {
  agent: string
  origins: readonly string[]
  protocol: string
  /** The nonce the page's script and style carry, which the response's policy names. */
  nonce: string
}

/** JSON that may sit in a `<script>` element: no `<` can end the element early. */
const inScript = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')

/** The window's script. Its strings are the words the designer reads in the window. */
const SCRIPT = `(function () {
  'use strict';
  var config = JSON.parse(document.getElementById('bridge-config').textContent);
  var origins = config.origins;
  var opener = window.opener;
  var title = document.getElementById('title');
  var status = document.getElementById('status');
  var studio = null;
  var token = null;
  var asking = false;
  var ended = false;

  function say(heading, text) {
    title.textContent = heading;
    status.textContent = text;
    document.title = heading;
  }
  function envelope(kind, fields) {
    var message = { polymorph: 'live', kind: kind };
    for (var key in fields) message[key] = fields[key];
    return message;
  }
  function tell(origin, kind, fields) {
    if (opener && !opener.closed) opener.postMessage(envelope(kind, fields || {}), origin);
  }
  function post(path, body) {
    return fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
      credentials: 'omit',
      keepalive: path === '/bye'
    });
  }

  if (!opener) {
    say('Open this window from Studio', 'In Studio, choose Connect an agent and type the code your agent gave you.');
    return;
  }

  function end(by) {
    if (ended) return;
    ended = true;
    if (token !== null && by !== 'agent') post('/bye', { token: token }).catch(function () {});
    if (studio !== null) tell(studio, 'closed', { by: by });
    say('The connection has ended', by === 'agent'
      ? config.agent + ' ended the connection. You can close this window.'
      : 'You can close this window.');
    window.setTimeout(function () { window.close(); }, 200);
  }

  function listen() {
    post('/stream', { token: token }).then(function (response) {
      if (!response.ok || !response.body) throw new Error('refused');
      var reader = response.body.getReader();
      var decoder = new TextDecoder();
      var buffered = '';
      function read() {
        return reader.read().then(function (chunk) {
          if (chunk.done) { end('agent'); return; }
          buffered += decoder.decode(chunk.value, { stream: true });
          var lines = buffered.split('\\n');
          buffered = lines.pop();
          for (var i = 0; i < lines.length; i += 1) {
            if (lines[i] === '') continue;
            var message;
            try { message = JSON.parse(lines[i]); } catch (error) { continue; }
            if (message.kind === 'bye') { end('agent'); return; }
            tell(studio, 'message', { message: message });
          }
          return read();
        });
      }
      return read();
    }).catch(function () { end('agent'); });
  }

  function hello(origin, code) {
    if (asking || typeof code !== 'string' || code.length > 64) return;
    asking = true;
    post('/hello', { code: code, origin: origin }).then(function (response) {
      return response.json().then(function (answer) { return { ok: response.ok, answer: answer }; });
    }).then(function (result) {
      asking = false;
      if (!result.ok) {
        tell(origin, 'refused', { reason: String(result.answer.refused || 'code') });
        return;
      }
      studio = origin;
      token = result.answer.token;
      say('Studio is connected to ' + config.agent,
        'Keep this window open while ' + config.agent + ' works in Studio. Closing it ends the connection.');
      tell(studio, 'connected', { agent: config.agent });
      listen();
    }).catch(function () {
      asking = false;
      tell(origin, 'refused', { reason: 'unreachable' });
    });
  }

  function send(message) {
    post('/send', { token: token, message: message }).then(function (response) {
      if (response.status === 403) end('agent');
    }).catch(function () { end('agent'); });
  }

  window.addEventListener('message', function (event) {
    if (event.source !== opener || origins.indexOf(event.origin) === -1) return;
    if (studio !== null && event.origin !== studio) return;
    var data = event.data;
    if (typeof data !== 'object' || data === null || data.polymorph !== 'live') return;
    if (data.kind === 'hello' && studio === null) hello(event.origin, data.code);
    else if (data.kind === 'send' && token !== null && !ended) send(data.message);
    else if (data.kind === 'bye' && token !== null) end('studio');
  });
  window.addEventListener('pagehide', function () { end('window'); });
  window.setInterval(function () { if (opener.closed) end('studio'); }, 1000);

  for (var i = 0; i < origins.length; i += 1) {
    try { opener.postMessage(envelope('ready', { protocol: config.protocol }), origins[i]); } catch (error) {}
  }
})();`

/** The window's page, whole. */
export function bridgePage({ agent, origins, protocol, nonce }: BridgePageOptions): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Connecting Studio to your agent</title>
<style nonce="${nonce}">
:root { color-scheme: light dark; font-family: system-ui, sans-serif; line-height: 1.5; }
body { margin: 0; padding: 24px; }
h1 { font-size: 1.125rem; margin: 0 0 8px; }
p { margin: 0; }
</style>
</head>
<body>
<main>
<h1 id="title">Connecting Studio to your agent</h1>
<p id="status" role="status">Waiting for Studio.</p>
</main>
<script type="application/json" id="bridge-config">${inScript({ agent, origins, protocol })}</script>
<script nonce="${nonce}">${SCRIPT}</script>
</body>
</html>
`
}

/** The content security policy the page is served under. */
export function bridgePolicy(nonce: string): string {
  return [
    "default-src 'none'",
    `script-src 'nonce-${nonce}'`,
    `style-src 'nonce-${nonce}'`,
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ')
}
