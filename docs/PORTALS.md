# Uploading to game portals

Actions -> **Build & deploy Prismfang** -> latest run -> Artifacts:

- `prismfang-poki`: loads the Poki SDK, sends loading/gameplay events, asks for an ad break before each run.
- `prismfang-web-portals`: no SDK, no service worker, no off-site links. Other portals may require their own SDK.

`index.html` is at the root of each zip. Test the Poki one in the Poki Inspector (developers.poki.com/guide/inspector)
with "Force show ads" on. Poki asks for web exclusivity, so check that before uploading elsewhere.

## Background music

Commit your track as `music/theme.mp3` (or wav, ogg, flac, m4a). The build converts it and the game loops it
in place of the built-in synth music. Make it a seamless loop of 60-120 s with no vocals.
