/*!
 * Beexy Transport: hosted loader
 * ---------------------------------------------------------------------------
 * Unsandboxed browser JS, injected by the Beexy Transport Data Transmitter GTM
 * template via injectScript from cdn-beexy-transport@1.x. Reads queued event
 * payloads off `window._bxTransportQ` and POSTs each to the client's sGTM
 * /api-experience endpoint as a JSON string body with a text/plain Content-Type
 * (fetch + keepalive), so PII never rides the request URL. text/plain keeps the
 * cross-origin POST a CORS "simple request" (no OPTIONS preflight), so it is not
 * blocked by sGTM hosts that mishandle credentialed preflights.
 *
 * Why this file exists: the GTM WEB sandbox cannot POST (sendPixel is
 * GET-only; there is no fetch/sendBeacon/XMLHttpRequest). This hosted helper
 * runs in real page context, where fetch IS available; it is the mechanism
 * that moves the payload off the URL and into a body.
 *
 * Queue item shape: { endpoint: string, data: object, debug?: boolean }
 * Transport: fetch(POST, text/plain, keepalive) with a sendBeacon fallback.
 * fetch is the primary path because it can also carry request headers, which
 * sendBeacon cannot.
 * ---------------------------------------------------------------------------
 */
(function () {
  'use strict';

  var BEEXY_TRANSPORT_LOADER_VERSION = '1.0.0';

  // Ensure the queue exists (the Transmitter may inject this loader on the
  // first event, before or after pushing).
  var q = window._bxTransportQ = window._bxTransportQ || [];

  // Expose the loaded version for debugging (console: window._bxTransportLoaderVersion).
  window._bxTransportLoaderVersion = BEEXY_TRANSPORT_LOADER_VERSION;

  function warn(item, msg, err) {
    if (item && item.debug && typeof console !== 'undefined' && console.warn) {
      console.warn('[beexy-transport-loader] ' + msg, err || '');
    }
  }

  function send(item) {
    if (!item || typeof item.endpoint !== 'string' || !item.endpoint ||
        !item.data || typeof item.data !== 'object') {
      warn(item, 'skipped malformed queue item');
      return 0;
    }

    var body = JSON.stringify(item.data);

    // Primary: fetch with keepalive (survives page unload; ~64KB body cap,
    // far above realistic payloads). keepalive also lets a later increment
    // attach an Authorization header, which sendBeacon cannot do.
    if (typeof fetch === 'function') {
      fetch(item.endpoint, {
        method: 'POST',
        // Content-Type: 'text/plain' (NOT application/json) is deliberate. text/plain
        // is a CORS-safelisted value, so this cross-origin POST is a "simple request"
        // and the browser sends NO OPTIONS preflight. application/json would force a
        // preflight, which some sGTM hosts (e.g. a TAGGRS/nginx edge) answer themselves
        // with an incomplete CORS policy missing Access-Control-Allow-Credentials,
        // blocking the credentialed POST outright (seen on a TAGGRS host).
        // text/plain makes delivery host-agnostic. The body is still a JSON string; the
        // Receiver parses it regardless of Content-Type (getRequestBody + JSON.parse).
        headers: { 'Content-Type': 'text/plain' },
        body: body,
        keepalive: true,
        // credentials:'include' so the same-site sGTM preview cookies
        // (gtm_preview/gtm_auth/gtm_debug) attach and the POST is claimed by the
        // server-side Tag Assistant / sGTM Preview session, matching the old
        // sendPixel GET. 'omit' silently hid it. As a simple
        // request there is no preflight, so only the actual response must carry the
        // echoed Origin + Access-Control-Allow-Credentials: true (Receiver v3.10.0 does;
        // wildcard '*' + credentials is browser-blocked).
        credentials: 'include',
        mode: 'cors'
      }).catch(function (err) { warn(item, 'fetch failed', err); });
      return 0;
    }

    // Fallback: sendBeacon (no custom headers, no response) for browsers
    // without fetch. The Receiver parses the JSON body regardless of the
    // declared Content-Type.
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try { navigator.sendBeacon(item.endpoint, body); }
      catch (e) { warn(item, 'sendBeacon failed', e); }
      return 0;
    }

    warn(item, 'no transport available (no fetch, no sendBeacon)');
    return 0;
  }

  // 1) Drain anything queued before this loader executed (FIFO).
  while (q.length) { send(q.shift()); }

  // 2) Process everything pushed from now on. The Transmitter pushes via GTM
  //    createQueue('_bxTransportQ'), which calls this same array's .push(), so
  //    replacing .push routes every subsequent event straight to send().
  q.push = function (item) { return send(item); };
})();
