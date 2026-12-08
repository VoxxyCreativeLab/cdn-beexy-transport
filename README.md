# cdn-beexy-transport

Public CDN distribution repo for the **Beexy Transport** loader (Voxxy Creative Lab), served through jsDelivr at `@1.x`.

This repo is a distribution mirror. The single source of truth for the loader is the private development repo of Beexy Transport (`src/loader/`). Do not edit files here directly; they are synced from source on each release with `/cut-cdn-release`.

## Served assets

| Path | Purpose |
|---|---|
| `beexy-transport-loader.js` | Thin loader injected by the Beexy Transport Data Transmitter GTM template. Reads the queued event payloads off `window._bxTransportQ` and posts each one (JSON body, `fetch` with `keepalive`) to the client's server container endpoint. The GTM web sandbox cannot post, so this hosted helper is what keeps personal data off the request address. |
| `beexy-tracking-helper.js` | The Beexy tracking helper, a copy of Beexy Identity's reader, which the Data Transmitter's standard page_view tag loads on Comb and Hive sites. |

Every release pushes a new version tag, so the range `@1.x` serves the latest 1.x loader:

```
https://cdn.jsdelivr.net/gh/VoxxyCreativeLab/cdn-beexy-transport@1.x/beexy-transport-loader.js
```

Before version 8.0.0 of the Data Transmitter, the loader and the tracking helper were served from `cdn-beexy-pixel`, when the product was named Beexy Pixel. That repo stays frozen and keeps serving the templates that load it until they are re-imported.
