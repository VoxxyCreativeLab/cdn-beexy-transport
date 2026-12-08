// Beexy tracking helper 4.0.0, served by Beexy Transport. Reads Beexy Identity's cookies for tags and page code. Voxxy Creative Lab.
(function () {
  "use strict";
  var FILE = { kind: 'transport', writer: 'identity', debug: false };
  var RUN = { sessionIsNew: null };
  // Shared reading part: identical in both files.
  var DAY_S = 86400, IDENTITY_S = 33696000, SESSION_S = 1800, CAMPAIGN_S = 7776000;
  var CLICK_IDS = ['gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'li_fat_id', 'ttclid', 'rdt_cid', 'epik', 'twclid',
    'dclid', 'gclsrc', 'gad_source', 'awc', 'irclickid', 'srsltid', 'ScCid', 'gad_campaignid', 'cjevent', 'tduid',
    'ps_xid', 'fpr', 'sscid', 'obclid', 'tblci', 'yclid', 'oppref'];
  var CLICK_DAYS = {
    gclid: 90, gbraid: 90, wbraid: 90, dclid: 90, gclsrc: 90, gad_source: 90, gad_campaignid: 90, srsltid: 90,
    fbclid: 90, msclkid: 90, rdt_cid: 90, awc: 90, sscid: 90, ps_xid: 90, fpr: 90, obclid: 90,
    li_fat_id: 30, ttclid: 30, irclickid: 30, tblci: 30, oppref: 30,
    sccid: 28, yclid: 21, epik: 365, tduid: 365, twclid: 390, cjevent: 396
  };
  var CMPS = [
    ['beexy', 'beexy_consent', '"analytics":true', '"marketing":true', '"preferences":true'],
    ['cookiebot', 'CookieConsent', 'statistics:true', 'marketing:true', 'preferences:true'],
    ['cookieconfirm', 'CC_p_accepted_cookies', '"analytics"', '"marketing"', ''],
    ['cookieyes', 'cookieyes-consent', 'analytics:yes', 'advertisement:yes', ''],
    ['onetrust', 'OptanonConsent', 'C0002:1', 'C0004:1', 'C0003:1'],
    ['cookiefirst', 'cookiefirst-consent', '"performance":true', '"advertising":true', ''],
    ['cookiescript', 'CookieScriptConsent', '"performance"', '"targeting"', '']
  ];
  var FIRST_COPIES = [
    ['_bx_first_gcl_aw', ['_gcl_aw'], 'marketing'], ['_bx_first_fpgclaw', ['FPGCLAW'], 'marketing'],
    ['_bx_first_fbc', ['_fbc'], 'marketing'], ['_bx_first_fbp', ['_fbp'], 'marketing'],
    ['_bx_first_au', ['FPAU', '_gcl_au'], 'marketing'], ['_bx_first_scid', ['_scid'], 'marketing'],
    ['_bx_first_ttp', ['_ttp'], 'marketing'], ['_bx_first_uetvid', ['_uetvid'], 'marketing'],
    ['_bx_first_obref', ['__obref'], 'marketing'], ['_bx_first_ga', ['_ga'], 'analytics']
  ];
  var STRIPE_CLICKS = ['gclid', 'fbclid', 'li_fat_id', 'msclkid', 'ttclid'];
  function unknownState() { return { necessary: 'granted', preferences: 'unknown', analytics: 'unknown', marketing: 'unknown' }; }

  function log() {
    if (FILE.debug && typeof console !== 'undefined' && console.log) console.log.apply(console, arguments);
  }
  function logError() {
    if (typeof console !== 'undefined' && console.error) console.error.apply(console, arguments);
  }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function safeDecode(v) {
    try { return decodeURIComponent(v); } catch (e) { return v; }
  }
  function readRaw(name) {
    var ca = document.cookie ? document.cookie.split(';') : [];
    for (var i = 0; i < ca.length; i++) {
      var c = ca[i].replace(/^\s+/, '');
      if (c.indexOf(name + '=') === 0) return c.substring(name.length + 1);
    }
    return null;
  }
  function toNumber(v) {
    var n = v === null || v === '' ? NaN : Number(v);
    return isNaN(n) ? null : n;
  }
  function fromB64url(raw) {
    try {
      var b = raw.split('-').join('+').split('_').join('/');
      while (b.length % 4 !== 0) b += '=';
      var bin = atob(b);
      try { return decodeURIComponent(escape(bin)); } catch (e) { return bin; }
    } catch (e) {
      return null;
    }
  }
  function looksLegacy(v) {
    return v.indexOf('%') !== -1 || v.indexOf('.') !== -1 || v.indexOf(':') !== -1 || v.indexOf('|') !== -1;
  }
  function readEncoded(name) {
    var raw = readRaw(name);
    if (!raw) return null;
    return looksLegacy(raw) ? safeDecode(raw) : fromB64url(raw);
  }
  function parsePairs(s) {
    if (!s) return null;
    var out = {}, any = false, parts = s.split('&');
    for (var i = 0; i < parts.length; i++) {
      var e = parts[i].indexOf('=');
      if (e < 1) continue;
      out[safeDecode(parts[i].substring(0, e))] = safeDecode(parts[i].substring(e + 1));
      any = true;
    }
    return any ? out : null;
  }
  // The address is cleaned as Identity's head script cleans it (templates/client-snippet/beexy-loader-init.js): a pair
  // is dropped when its value is longer than 1,024 characters, its name holds a private word, or its value looks like
  // an e-mail address.
  var PRIVATE = ('auth token jwt bearer password passwd pwd pass secret credential apikey api_key key otp code session sid ' +
    'sig signature reset verify confirm email mail').split(' ');
  var SPACES = [9, 10, 11, 12, 13, 32, 160, 5760, 8192, 8193, 8194, 8195, 8196, 8197, 8198, 8199, 8200, 8201, 8202, 8232, 8233,
    8239, 8287, 12288, 65279];
  function spaceOrAt(c) { return c === 64 || SPACES.indexOf(c) !== -1; }
  function emailish(v) {
    for (var p = 1; p < v.length; p++) {
      if (v.charCodeAt(p) !== 64 || spaceOrAt(v.charCodeAt(p - 1))) continue;
      var e = p + 1;
      while (e < v.length && !spaceOrAt(v.charCodeAt(e))) e++;
      var run = v.slice(p + 1, e), dot = run.indexOf('.', 1);
      if (dot !== -1 && dot <= run.length - 2) return true;
    }
    return false;
  }
  function privatePair(rawKey, rawValue) {
    if (rawValue.length > 1024) return true;
    var k = rawKey.toLowerCase();
    for (var i = 0; i < PRIVATE.length; i++) if (k.indexOf(PRIVATE[i]) !== -1) return true;
    return emailish(safeDecode(rawValue));
  }
  function collectUrlParams(href) {
    var out = {};
    function add(qs) {
      var pairs = qs.split('&');
      for (var i = 0; i < pairs.length; i++) {
        if (pairs[i] === '') continue;
        var e = pairs[i].indexOf('=');
        if (privatePair(e === -1 ? pairs[i] : pairs[i].substring(0, e), e === -1 ? '' : pairs[i].substring(e + 1))) continue;
        new URLSearchParams(pairs[i]).forEach(function (v, k) { if (!has(out, k)) out[k] = v; });
      }
    }
    try {
      var hashAt = href.indexOf('#');
      var main = hashAt === -1 ? href : href.substring(0, hashAt);
      var hash = hashAt === -1 ? '' : href.substring(hashAt + 1);
      if (main.indexOf('?') !== -1) add(main.substring(main.indexOf('?') + 1));
      if (hash.indexOf('?') !== -1) add(hash.substring(hash.indexOf('?') + 1));
    } catch (e) {
      logError('[BeexyTrackingHelper] URL param collection failed:', e);
    }
    return out;
  }
  function bannerState() {
    for (var i = 0; i < CMPS.length; i++) {
      var raw = readRaw(CMPS[i][1]);
      if (!raw) continue;
      var v = safeDecode(raw);
      if (CMPS[i][0] === 'beexy') {
        var rec = null;
        try { rec = JSON.parse(v); } catch (e) { rec = null; }
        if (rec && typeof rec.exp === 'number' && rec.exp <= Math.floor(new Date().getTime() / 1000)) {
          return { source: 'beexy, past its end date', state: unknownState() };
        }
      }
      var s = {
        necessary: 'granted',
        preferences: CMPS[i][4] ? (v.indexOf(CMPS[i][4]) !== -1 ? 'granted' : 'denied') : 'unknown',
        analytics: v.indexOf(CMPS[i][2]) !== -1 ? 'granted' : 'denied',
        marketing: v.indexOf(CMPS[i][3]) !== -1 ? 'granted' : 'denied'
      };
      if (CMPS[i][0] === 'beexy' && s.marketing === 'granted' && v.indexOf('"gpcApplied":true') !== -1) s.marketing = 'denied';
      return { source: CMPS[i][0], state: s };
    }
    return null;
  }
  function resolveConsent() {
    try {
      var b = bannerState();
      if (b) return b;
      if (typeof Cookiebot !== 'undefined' && Cookiebot.consent) {
        return { source: 'cookiebot page object', state: {
          necessary: 'granted',
          preferences: Cookiebot.consent.preferences ? 'granted' : 'denied',
          analytics: Cookiebot.consent.statistics ? 'granted' : 'denied',
          marketing: Cookiebot.consent.marketing ? 'granted' : 'denied'
        } };
      }
      if (typeof OnetrustActiveGroups !== 'undefined') {
        return { source: 'onetrust page object', state: {
          necessary: 'granted',
          preferences: OnetrustActiveGroups.indexOf('C0003') > -1 ? 'granted' : 'denied',
          analytics: OnetrustActiveGroups.indexOf('C0002') > -1 ? 'granted' : 'denied',
          marketing: OnetrustActiveGroups.indexOf('C0004') > -1 ? 'granted' : 'denied'
        } };
      }
      if (window.dataLayer) {
        // Google's entries in order: the first setting, then each update changes only the kinds it names.
        // A kind counts as answered only when an update names it.
        var g = {}, named = {}, seen = false, updated = false, KINDS = ['functionality_storage', 'analytics_storage', 'ad_storage'];
        for (var i = 0; i < window.dataLayer.length; i++) {
          var item = window.dataLayer[i];
          if (!item) continue;
          var isDefault = !!(item[0] === 'consent' && item[1] === 'default' && item[2]);
          var cm = item[0] === 'consent' && (item[1] === 'update' || item[1] === 'default') && item[2] ? item[2] : (item.event === 'consent_update' ? item : null);
          if (!cm) continue;
          seen = true;
          if (!isDefault) updated = true;
          for (var k = 0; k < KINDS.length; k++) {
            if (!has(cm, KINDS[k]) || (isDefault && named[KINDS[k]])) continue;
            g[KINDS[k]] = cm[KINDS[k]];
            if (!isDefault) named[KINDS[k]] = true;
          }
        }
        if (seen) {
          return { source: updated ? 'google consent mode' : 'google consent mode default', state: {
            necessary: 'granted',
            preferences: g.functionality_storage || 'denied',
            analytics: g.analytics_storage || 'denied',
            marketing: g.ad_storage || 'denied'
          }, answered: { analytics: !!named.analytics_storage, marketing: !!named.ad_storage } };
        }
      }
    } catch (e) {
      logError('[BeexyTrackingHelper] Error in getConsentState:', e);
    }
    return { source: 'none', state: unknownState() };
  }
  function granted(cat) { return resolveConsent().state[cat] === 'granted'; }

  var EARLY = { href: '', params: {} };
  try {
    EARLY.href = String(window.location.href);
    EARLY.params = collectUrlParams(EARLY.href);
  } catch (e) {
    logError('[BeexyTrackingHelper] Early read failed:', e);
  }

  var helper = {
    handleError: function (e, func) { logError('[BeexyTrackingHelper] Error in ' + func + ':', e); },
    readCookie: function (name) {
      try { var raw = readRaw(name); return raw === null ? null : safeDecode(raw); }
      catch (e) { this.handleError(e, 'readCookie'); return null; }
    },
    deleteCookie: function (name) {
      try {
        var tail = '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
        var parts = location.hostname.split('.');
        for (var i = 2; i <= parts.length; i++) document.cookie = name + tail + '; domain=' + parts.slice(-i).join('.');
        document.cookie = name + tail;
        return true;
      } catch (e) { this.handleError(e, 'deleteCookie'); return false; }
    },
    getUserId: function () {
      try { return granted('analytics') ? this.readCookie('_bx_uid') : null; }
      catch (e) { this.handleError(e, 'getUserId'); return null; }
    },
    getSessionId: function () {
      try {
        if (!granted('analytics')) return { id: null, isNew: null };
        return { id: this.readCookie('_bx_sid') || null, isNew: RUN.sessionIsNew };
      } catch (e) { this.handleError(e, 'getSessionId'); return { id: null, isNew: null }; }
    },
    getClickIdsFromUrl: function () {
      try {
        var now = collectUrlParams(String(window.location.href)), out = {};
        for (var i = 0; i < CLICK_IDS.length; i++) {
          var v = now[CLICK_IDS[i]] || EARLY.params[CLICK_IDS[i]];
          if (v) out[CLICK_IDS[i].toLowerCase()] = v;
        }
        return out;
      } catch (e) { this.handleError(e, 'getClickIdsFromUrl'); return {}; }
    },
    getPersistedClickIds: function () {
      try {
        var out = {};
        for (var i = 0; i < CLICK_IDS.length; i++) {
          var id = CLICK_IDS[i].toLowerCase(), v = this.readCookie('_bx_click_' + id);
          if (v) out[id] = v;
        }
        return out;
      } catch (e) { this.handleError(e, 'getPersistedClickIds'); return {}; }
    },
    getGA4ClientId: function () {
      try {
        var ga = this.readCookie('_ga');
        var m = ga ? ga.match(/GA\d+\.\d+\.(.+)/) : null;
        return m && m[1] ? m[1] : null;
      } catch (e) { this.handleError(e, 'getGA4ClientId'); return null; }
    },
    getGA4SessionId: function () {
      try {
        var cookies = document.cookie.split(';');
        for (var i = 0; i < cookies.length; i++) {
          var c = cookies[i].replace(/^\s+/, '');
          if (c.indexOf('_ga_') !== 0 || c.indexOf('=') === -1) continue;
          var value = safeDecode(c.substring(c.indexOf('=') + 1));
          if (value.indexOf('GS2') === 0) {
            var sections = value.replace(/^GS2\.\d+\./, '').split('$');
            for (var j = 0; j < sections.length; j++) {
              if (sections[j].charAt(0) === 's') {
                var sid = parseInt(sections[j].slice(1), 10);
                if (!isNaN(sid) && sid > 0) return sid;
              }
            }
          }
          if (value.indexOf('GS1') === 0) {
            var seg = value.split('.');
            if (seg.length >= 3) {
              var old = parseInt(seg[2], 10);
              if (!isNaN(old) && old > 0) return old;
            }
          }
        }
        return null;
      } catch (e) { this.handleError(e, 'getGA4SessionId'); return null; }
    },
    getLandingPage: function () {
      try { return granted('analytics') ? readEncoded('_bx_lp') : null; }
      catch (e) { this.handleError(e, 'getLandingPage'); return null; }
    },
    getReferrer: function () {
      try { return granted('analytics') ? readEncoded('_bx_ref') : null; }
      catch (e) { this.handleError(e, 'getReferrer'); return null; }
    },
    getConsentState: function () { return resolveConsent().state; },
    canTrack: function (type) {
      var c = this.getConsentState();
      if (type === 'analytics') return c.analytics === 'granted';
      if (type === 'marketing') return c.marketing === 'granted';
      if (type === 'preferences') return c.preferences === 'granted';
      return c.necessary === 'granted';
    },
    getDeclaredCookies: function () {
      function row(name, purpose, s, cat) { return { name: name, purpose: purpose, ttl_days: s / DAY_S, category: cat, writer: FILE.writer }; }
      var housekeeping = [
        row('_bx_uid', 'User identifier', IDENTITY_S, 'analytics'), row('_bx_iat', 'First seen', IDENTITY_S, 'analytics'),
        row('_bx_sid', 'Session identifier', SESSION_S, 'analytics'), row('_bx_lp', 'Landing page', SESSION_S, 'analytics'),
        row('_bx_ref', 'Referrer', SESSION_S, 'analytics'), row('_bx_utm', 'Campaign', CAMPAIGN_S, 'analytics'),
        row('_bx_ft', 'First visit', IDENTITY_S, 'analytics'), row('_bx_la', 'Last activity', IDENTITY_S, 'analytics'),
        row('_bx_sc', 'Session count', IDENTITY_S, 'analytics'), row('_bx_pc', 'Page count', IDENTITY_S, 'analytics'),
        row('_bx_win_start', 'Counting window start', IDENTITY_S, 'analytics'), row('_bx_churn', 'Returns after a long absence', IDENTITY_S, 'analytics')
      ];
      var clicks = [], copies = [], i;
      for (i = 0; i < CLICK_IDS.length; i++) {
        var id = CLICK_IDS[i].toLowerCase();
        clicks.push(row('_bx_click_' + id, 'Click identifier ' + id, CLICK_DAYS[id] * DAY_S, 'marketing'));
      }
      for (i = 0; i < FIRST_COPIES.length; i++) {
        copies.push(row(FIRST_COPIES[i][0], 'First copy of ' + FIRST_COPIES[i][1].join(' or '), IDENTITY_S, FIRST_COPIES[i][2]));
      }
      return { housekeeping: housekeeping, url_click_ids: clicks, first_copies: copies };
    },
    getStripeMetadata: function () {
      var p = this.getPersistedClickIds();
      var meta = {
        ga4_client_id: this.getGA4ClientId(), ga_session_id: this.getGA4SessionId(),
        bx_uid: this.getUserId(), bx_sid: this.getSessionId().id,
        gclid: p.gclid || null, fbclid: p.fbclid || null, li_fat_id: p.li_fat_id || null,
        msclkid: p.msclkid || null, ttclid: p.ttclid || null,
        landing_page: this.getLandingPage(), referrer: this.getReferrer()
      };
      for (var id in p) if (has(p, id) && STRIPE_CLICKS.indexOf(id) === -1) meta[id] = p[id];
      return meta;
    },
    getMetaExternalId: function () {
      try { return granted('marketing') ? this.readCookie('_bx_uid') : null; }
      catch (e) { this.handleError(e, 'getMetaExternalId'); return null; }
    },
    getFirstSeen: function () { return granted('analytics') || granted('marketing') ? toNumber(readRaw('_bx_iat')) : null; },
    getCampaign: function () { return granted('analytics') ? parsePairs(readEncoded('_bx_utm')) : null; },
    getFirstVisit: function () {
      if (!granted('analytics')) return null;
      var v = readEncoded('_bx_ft');
      if (!v) return null;
      var p = v.split('|');
      return { landing_page: safeDecode(p[0] || '') || null, referrer: safeDecode(p[1] || '') || null, campaign: parsePairs(safeDecode(p[2] || '')) };
    },
    getLastActivity: function () { return granted('analytics') ? toNumber(readRaw('_bx_la')) : null; },
    getSessionCount: function () { return granted('analytics') ? toNumber(readRaw('_bx_sc')) : null; },
    getPageCount: function () { return granted('analytics') ? toNumber(readRaw('_bx_pc')) : null; },
    getWindowStart: function () { return granted('analytics') ? toNumber(readRaw('_bx_win_start')) : null; },
    getChurnCount: function () { return granted('analytics') ? toNumber(readRaw('_bx_churn')) : null; },
    getFirstCopies: function () {
      var out = {};
      for (var i = 0; i < FIRST_COPIES.length; i++) {
        if (!granted(FIRST_COPIES[i][2])) continue;
        var v = this.readCookie(FIRST_COPIES[i][0]);
        if (v) out[FIRST_COPIES[i][0].substring(10)] = v;
      }
      return out;
    },
    debug: function () {
      if (typeof console === 'undefined' || !console.log) return;
      var c = resolveConsent();
      console.log('=== Beexy tracking helper (' + FILE.kind + ') 4.0.0 ===');
      console.log('Consent (' + c.source + '):', c.state);
      console.log('Visitor ID:', readRaw('_bx_uid'), 'First seen:', readRaw('_bx_iat'), 'Session ID:', readRaw('_bx_sid'));
      console.log('Landing page:', readEncoded('_bx_lp'), 'Referrer:', readEncoded('_bx_ref'));
      console.log('Campaign:', parsePairs(readEncoded('_bx_utm')), 'First visit:', readEncoded('_bx_ft'));
      console.log('Last activity:', readRaw('_bx_la'), 'Sessions:', readRaw('_bx_sc'), 'Pages:', readRaw('_bx_pc'),
        'Window start:', readRaw('_bx_win_start'), 'Churn:', readRaw('_bx_churn'));
      console.log('Click IDs in the address:', this.getClickIdsFromUrl(), 'Stored click IDs:', this.getPersistedClickIds());
      console.log('First copies:', this.getFirstCopies());
      console.log('GA4 client ID:', this.getGA4ClientId(), 'GA4 session ID:', this.getGA4SessionId());
      console.log('Declared cookies:', this.getDeclaredCookies());
      if (FILE.kind === 'writer') console.log('Identity on this page, so the writer writes nothing:', typeof window.BeexyLoader !== 'undefined');
      console.log('===');
    }
  };
  window.__beexyTrackingHelper = helper;
  // End of the shared reading part.
})();
