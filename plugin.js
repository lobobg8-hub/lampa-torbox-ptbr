(function () {
  'use strict';
  if (window.dublado_ptbr_ready) return;
  window.dublado_ptbr_ready = true;
  var VERSION = '2.1.0';
  var PROXY = 'https://lampa-dublado.lobobg8.workers.dev/torbox';
  var TORRENTIO = 'https://torrentio.strem.fun/brazuca/stream/';
  var currentId = null, currentType = 'movie';
  function fetchSubs() {
    if (!currentId) return Promise.resolve([]);
    return fetch('https://opensubtitles-v3.strem.io/subtitles/' + currentType + '/' + currentId + '.json')
      .then(function (r) { return r.json(); })
      .then(function (d) {
        return (d.subtitles || []).filter(function (x) { return x.lang === 'pob' || x.lang === 'por'; })
          .slice(0, 8).map(function (x, i) { return { url: x.url, label: 'Português ' + (i + 1) + (x.subtitleFileName ? ' — ' + x.subtitleFileName : '') }; });
      }).catch(function () { return []; });
  }
  function key() { return (Lampa.Storage.get('dublado_torbox_key', '') || '').trim(); }
  function askKey(cb) {
    Lampa.Input.edit({ title: 'Chave API do TorBox', value: key(), free: true }, function (v) {
      if (v) Lampa.Storage.set('dublado_torbox_key', v.trim());
      cb(key());
    });
  }
  function tb(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign(key() ? { 'Authorization': 'Bearer ' + key() } : {}, opts.headers || {});
    return fetch(PROXY + path, opts).then(function (r) { return r.json(); });
  }
  function magnet(hash, name) {
    return 'magnet:?xt=urn:btih:' + hash + '&dn=' + encodeURIComponent(name || hash);
  }
  function playUrl(url, title) {
    fetchSubs().then(function (subs) {
      var data = {
        url: url, title: title,
        translate: [
          { name: 'Português (dublado/dual)', language: 'pt' },
          { name: 'Original', language: 'en' }
        ],
        subtitles: subs
      };
      Lampa.Player.play(data);
      Lampa.Player.playlist([data]);
      if (subs.length) Lampa.Noty.show(subs.length + ' legenda(s) PT-BR no menu do player');
    });
  }
  function resolveTorBox(stream, title) {
    Lampa.Noty.show('TorBox: adicionando torrent...');
    var fd = new FormData();
    fd.append('magnet', magnet(stream.infoHash, title));
    fd.append('seed', '3');
    fd.append('allow_zip', 'false');
    tb('/v1/api/torrents/createtorrent', { method: 'POST', body: fd }).then(function (res) {
      if (!res.success || !res.data || !res.data.torrent_id) throw new Error(res.detail || 'createtorrent falhou');
      var tid = res.data.torrent_id, tries = 0;
      (function poll() {
        tb('/v1/api/torrents/mylist?id=' + tid).then(function (m) {
          var t = m.data;
          if (t && t.download_finished && t.files && t.files.length) {
            var files = t.files.filter(function (f) { return /\.(mkv|mp4|avi|mov|webm)$/i.test(f.name || f.short_name || ''); });
            files.sort(function (a, b) { return (b.size || 0) - (a.size || 0); });
            var f = files[stream.fileIdx || 0] || files[0];
            if (!f) throw new Error('nenhum arquivo de vídeo');
            return tb('/v1/api/torrents/requestdl?token=' + encodeURIComponent(key()) + '&torrent_id=' + tid + '&file_id=' + f.id)
              .then(function (dl) {
                if (!dl.success || !dl.data) throw new Error(dl.detail || 'requestdl falhou');
                playUrl(dl.data, title);
              });
          }
          if (++tries > 40) throw new Error('timeout: torrent não está em cache no TorBox');
          Lampa.Noty.show('TorBox: aguardando cache... ' + Math.round((t && t.progress || 0) * 100) + '%');
          setTimeout(poll, 3000);
        }).catch(function (e) { Lampa.Noty.show('Erro TorBox: ' + e.message); });
      })();
    }).catch(function (e) { Lampa.Noty.show('Erro TorBox: ' + e.message); });
  }
  function showStreams(movie) {
    var imdb = movie.imdb_id;
    if (!imdb) { Lampa.Noty.show('Sem IMDb ID neste título'); return; }
    var isSeries = !!(movie.name || movie.first_air_date);
    function load(id) {
      currentId = id; currentType = isSeries ? 'series' : 'movie';
      Lampa.Noty.show('Buscando dublado PT-BR...');
      Promise.all([TORRENTIO, 'https://torrentio.strem.fun/stream/'].map(function (b) {
        return fetch(b + (isSeries ? 'series' : 'movie') + '/' + id + '.json')
          .then(function (r) { return r.json(); })
          .catch(function () { return { streams: [] }; });
      })).then(function (a) { return { streams: (a[0].streams || []).concat(a[1].streams || []) }; })
        .then(function (data) {
          var seen = {};
          var streams = (data.streams || []).filter(function (x) {
            if (!x.infoHash || seen[x.infoHash]) return false;
            seen[x.infoHash] = 1;
            return !/\b(CAM|TS|SCR|HDCAM)\b/i.test(x.title || '');
          });
          var list = streams; // todas as opções, PT-BR primeiro no score
          function seeds(x) { var m = /👤\s*(\d+)/.exec(x.title || ''); return m ? parseInt(m[1]) : 0; }
          // Classificacao PT-BR em 5 niveis: legenda nunca conta como dublado.
          function nivel(x) {
            var t = x.title || '';
            var pt = /pt[- ]?br|portugu[eê]s brasileiro|brazilian portuguese|🇧🇷/i.test(t);
            if (/dublado/i.test(t)) return 1;
            if (/dual/i.test(t) && (pt || /portugu/i.test(t))) return 2;
            if (/dual/i.test(t) || /portugu|áudio portugu|🇵🇹/i.test(t)) return 3;
            if (/legenda|subtitle|subtitles|\bSUB\b/i.test(t) && (pt || /portugu/i.test(t))) return 4;
            return 5;
          }
          var ROTULO = {1:'[DUBLADO]',2:'[DUAL PT-BR]',3:'[PT?]',4:'[LEG PT-BR]',5:'[?]'};
          function score(x) {
            var t = x.title || '', sc = seeds(x);
            if (/1080p/i.test(t)) sc += 1000;
            if (/2160p|4k/i.test(t)) sc += 600;
            if (/\bAAC\b|2\.0/i.test(t)) sc += 250;
            if (/\bDTS\b/i.test(t)) sc -= 200;
            return sc;
          }
          list.sort(function (a, b) { return nivel(a) - nivel(b) || score(b) - score(a); });
          list = list.slice(0, 50);
          if (!list.length) { Lampa.Noty.show('Nenhum stream PT-BR encontrado'); return; }
          var title = movie.title || movie.name || '';
          function render(cached) {
            Lampa.Select.show({
              title: 'Dublado PT-BR — ' + title,
              items: list.map(function (x) {
                var lines = (x.title || '').split('\n');
                var codec = /\bAAC\b/i.test(x.title||'') ? ' [AAC]' : /\bDTS\b/i.test(x.title||'') ? ' [DTS sem áudio?]' : /\b(AC3|DDP|EAC3)\b/i.test(x.title||'') ? ' [AC3]' : '';
                return { title: (cached && cached[x.infoHash.toLowerCase()] ? '⚡ ' : '☁️ ') + ROTULO[nivel(x)] + ' ' + lines[0] + codec + (lines[1] ? ' — ' + lines[1] : ''), stream: x };
              }),
              onSelect: function (item) {
                Lampa.Select.close();
                if (key()) resolveTorBox(item.stream, title);
                else askKey(function (k) {
                  if (k) resolveTorBox(item.stream, title);
                  else if (window.Lampa && Lampa.Torserver) Lampa.Torserver.play(magnet(item.stream.infoHash, title), title);
                  else Lampa.Noty.show('Sem chave TorBox e sem TorrServer');
                });
              },
              onBack: function () {}
            });
          }
          if (key()) {
            var hashes = list.map(function (x) { return x.infoHash.toLowerCase(); }).join(',');
            tb('/v1/api/torrents/checkcached?hash=' + hashes + '&format=object&list_files=false')
              .then(function (r) {
                var cached = {};
                if (r && r.data) Object.keys(r.data).forEach(function (h) { if (r.data[h]) cached[h.toLowerCase()] = 1; });
                list.sort(function (a, b) {
                  var ca = cached[a.infoHash.toLowerCase()] ? 1 : 0, cb = cached[b.infoHash.toLowerCase()] ? 1 : 0;
                  return nivel(a) - nivel(b) || cb - ca || score(b) - score(a);
                });
                render(cached);
              })
              .catch(function () { render(null); });
          } else render(null);
        })
        .catch(function (e) { Lampa.Noty.show('Erro na busca: ' + e.message); });
    }
    if (isSeries) {
      Lampa.Input.edit({ title: 'Temporada:Episódio (ex 1:1)', value: '1:1', free: true }, function (v) {
        var p = String(v || '1:1').split(':');
        load(imdb + ':' + (parseInt(p[0]) || 1) + ':' + (parseInt(p[1]) || 1));
      });
    } else load(imdb);
  }
  var lastMovie = null;
  function currentMovie() {
    if (lastMovie) return lastMovie;
    try {
      var a = Lampa.Activity.active();
      return (a && (a.card || (a.object && a.object.card) || (a.data && a.data.movie))) || null;
    } catch (e) { return null; }
  }
  function inject() {
    var box = document.querySelector('.full-start-new__buttons, .full-start__buttons');
    if (!box || box.querySelector('.dublado-btn')) return;
    var btn = document.createElement('div');
    btn.className = 'full-start__button selector dublado-btn';
    btn.style.cssText = 'width:auto!important;height:3.2em!important;padding:0 1.2em!important;display:flex!important;align-items:center!important;justify-content:center!important;white-space:nowrap!important;color:#fff!important;font-size:15px!important;font-weight:600!important;';
    btn.textContent = 'Dublado PT-BR';
    btn.addEventListener('hover:enter', function () {
      var m = currentMovie();
      if (m) showStreams(m); else Lampa.Noty.show('Abra um filme ou série primeiro');
    });
    btn.addEventListener('click', function () {
      var m = currentMovie();
      if (m) showStreams(m);
    });
    box.appendChild(btn);
    try { Lampa.Controller.collectionSet(box); } catch (e) {}
  }
  function init() {
    if (window.plugin_dublado_ready) return;
    window.plugin_dublado_ready = true;
    Lampa.Listener.follow('full', function (e) { if (e.data && e.data.movie) lastMovie = e.data.movie; setTimeout(inject, 300); setTimeout(inject, 1200); });
    new MutationObserver(function () { inject(); }).observe(document.body, { childList: true, subtree: true });
    inject();
  }
  if (window.Lampa && Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') init(); });
    if (window.appready) init();
  }
})();
