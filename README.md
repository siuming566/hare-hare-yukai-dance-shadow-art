# Hare Hare Yukai · Silhouette dance

A silent, 59.94 fps Canvas animation based on the *Hare Hare Yukai* ending dance from *The Melancholy of Haruhi Suzumiya*. The 23 scenes contain 3,896 frames. No soundtrack or source video is included.

[Play the silent demo](https://siuming566.github.io/hare-hare-yukai-dance-shadow-art/) · For offline playback, download the repository and open `index.html` with the `clips` folder beside it.

| Control | Action |
| --- | --- |
| Space or click the picture | Play or pause |
| Left or Right | Seek two seconds |
| Home | Return to the start |
| Enter | Enter fullscreen |
| F or the fullscreen button | Toggle fullscreen |
| Timeline and Loop | Scrub by frame or repeat playback |

## Player

`silent_clock.js` supplies browser timing. `frames.js` holds scene boundaries. `player.js` draws vector paths at display resolution and preloads the next scene up to four seconds before a cut. The scripts in `clips/` contain Zstandard-compressed drawings. `unpack_player.js` decodes them in a Web Worker.

## Credits

Silhouette editing and player with assistance from OpenAI Codex.

The MIT license covers the original player software. The reference animation, characters and music remain the property of their respective rights holders. The bundled [fzstd 0.1.1](https://github.com/101arrowz/fzstd) decoder by Arjun Barrett includes its MIT notice in the worker source.
