# Mídias de teste

Usadas por `conformance/engine.json` (contrato de engine) e pelo preview web. Pequenas de propósito.

| Pasta/arquivo | O que é |
| --- | --- |
| `sample.mp4` | 40 s, 854x480, H.264 + AAC (ffmpeg `testsrc2`). |
| `hls/` | Primeiros 12 s do `sample.mp4` em HLS (TS), sem DRM. |
| `clearkey/` | Primeiros 12 s em DASH com DRM ClearKey (CENC). KID `8a5f3ab0e1d24c55a1b2c3d4e5f60718`, chave `1f2e3d4c5b6a79880a1b2c3d4e5f6071`. |

Como foram geradas (Shaka Packager 3.4.2):

```bash
ffmpeg -i sample.mp4 -t 12 -c copy clip.mp4
packager "in=clip.mp4,stream=video,init_segment=clearkey/video/init.mp4,segment_template=clearkey/video/\$Number\$.m4s" \
  "in=clip.mp4,stream=audio,init_segment=clearkey/audio/init.mp4,segment_template=clearkey/audio/\$Number\$.m4s" \
  --enable_raw_key_encryption --keys "label=:key_id=<KID>:key=<CHAVE>" --protection_systems CommonSystem \
  --clear_lead 0 --segment_duration 4 --generate_static_live_mpd --mpd_output clearkey/manifest.mpd
packager "in=clip.mp4,stream=video,segment_template=hls/video_\$Number\$.ts,playlist_name=video.m3u8" \
  "in=clip.mp4,stream=audio,segment_template=hls/audio_\$Number\$.ts,playlist_name=audio.m3u8,hls_group_id=audio,hls_name=main" \
  --segment_duration 4 --hls_master_playlist_output hls/master.m3u8
```

Widevine, PlayReady e FairPlay exigem CDM de verdade (navegador com licença, TV, Android), então ficam
fora da CI; use os streams de demonstração em `docs/drm.md`.
