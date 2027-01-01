# Lampa PT-BR

Plugins do Lampa para conteúdo dublado em português brasileiro, via TorBox.

## Instalar (Lampa → Configurações → Extensões → Adicionar extensão)

| Plugin | URL |
|---|---|
| Dublado PT-BR | `https://lampa-dublado.lobobg8.workers.dev/plugin.js` |
| Fontes (agregador) | `https://lampa-fontes.lobobg8.workers.dev/plugin.js` |
| Zoom 72% | `https://lampa-zoom.lobobg8.workers.dev/zoom.js` |
| TorBox (terceiro) | `https://slonce70.github.io/addon_lampa_torbox/torbox-lampa-plugin.js` |

No plugin TorBox de terceiro, em Configurações dele: chave API do TorBox +
URL CORS-proxy `https://lampa-dublado.lobobg8.workers.dev` (não adicionar o proxy como extensão).

## Dublado PT-BR (`plugin.js`)

- Botão **Dublado PT-BR** no card do filme/série.
- Busca Torrentio Brazuca + Torrentio global em paralelo, deduplica por hash,
  mostra **todas as opções** (PT-BR primeiro), marca ⚡ em cache no TorBox / ☁️ fora,
  e o codec de áudio (`[AAC]`, `[AC3]`, `[DTS sem áudio?]`).
- Reproduz via TorBox (chave pedida na 1ª reprodução, salva só no Lampa) ou TorrServer.
- Player recebe faixas de áudio Português/Original (troca no menu do player em dual)
  e legendas PT-BR do OpenSubtitles (menu de legendas do player).
- Sem áudio geralmente é codec DTS/AC3 que o player não decodifica: prefira `[AAC]`.

## Workers (`workers/`)

- `lampa-dublado.js` — serve `plugin.js` deste repo, proxy `/torbox/*` e CORS proxy
  com allowlist (`api.torbox.app`, `jacred.xyz`, `jr.maxvol.pro`). Sem secrets.
- `lampa-fontes.js` — agregador Brazuca + global em `/stream/movie/tt....json`
  e `/stream/series/tt....:1:1.json`.

## Aviso

Uso pessoal. Nenhuma chave é armazenada nos Workers; não cole sua chave TorBox em prints.
