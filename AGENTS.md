# Moonlight Museum

Moonlight Museum is a personal photography portfolio you can walk through. The photographer built it to share favorite images and the stories behind them. Give visitors two equally good ways to explore. They can wander into a gallery and discover a picture on the wall, or open **View All Photos** immediately. Both paths should lead to the same photograph, story and Flickr link.

## Art direction

Use the existing rooms as the visual reference. The MapleStory influence comes through in the side-scrolling movement, expressive character and crisp pixel art. Ground the setting in recognizable places and everyday life. Keep the mood quiet enough to linger over a photograph.

- **Main Lobby** draws on the Metropolitan Museum of Art at dusk. Preserve the warm stone, soft lantern light, sculptures and balanced composition around the working elevator. The central façade is mirrored. The surrounding room can have natural variation.
- **Korea** feels like looking out from Namsan Seoul Tower at night. Keep the interior dim, modern and front-facing, with cool grey walls, glass and matching reflections. Let the distant Seoul skyline draw the eye. Preserve the slower parallax behind the windows and the panoramic binocular view. Stars twinkle and city lights brighten and dim gently.
- **Future floors** should evoke their own place through architecture, light and a view or interaction specific to that location. Keep the controls and photo experience familiar. Texas, New York and Massachusetts are currently placeholders.

When refining one detail, preserve the parts of the scene the photographer already likes. Judge the result in the room at playing size. Compare pixel size, palette, brightness and scale with neighboring objects. Check that bases touch the floor, shadows sit behind sprites and soft glows leave the pixel edges clear. Center each stepped oval shadow under the visible base, accounting for transparent margins.

## Photos and interface

- Pixelate the photos **only on the walls**. Match the apparent block size across portrait and landscape frames. Use unpixelated Flickr images in the chooser, gallery and viewer. Preserve the full composition and native aspect ratio there.
- Keep the museum faintly visible behind a dark vignette. Use the same borderless presentation for the chooser, galleries, viewer, About Me and How to play. Avoid opaque panels around the content.
- On wide screens, place portrait stories to the right. Fit landscapes and their stories together on one screen where possible, with left-aligned descriptions about 90% of the image width. Leave breathing room around the title and Flickr link. Keep long captions accessible on small screens.
- Preserve the photographer's own About Me text, portrait and labeled social links when changing layout. Keep How to play useful across floors with visual keycaps and general instructions.
- Support keyboard and pointer or touch interaction. Keep **E** for nearby interactions and **Escape** for closing overlays. On stacked walls, offer the available photos vertically with their titles, in the same order as on the wall.

## Working in this repository

- Start with [README.md](README.md) for coordinates, sprite dimensions, pixelation settings and commands. The site uses plain HTML, CSS and JavaScript. Scene markup lives in `index.html`, positioning and presentation in `style.css`, and movement, interactions and shared viewers in `game.js`.
- Keep original artwork in `assets/` and runtime pixel art in `assets/pixelated/`. Preserve aspect ratios and transparent margins when replacing sprites. Keep movable or reusable objects separate and fixed architectural details in the background. Archive retired art in `unused-art/`.
- The resident is a modern New Yorker. Keep one consistent head over the animated body. Tie the walk cycle to distance traveled and reserve breathing for idle. Check both directions and the transition to rest.
- Keep curation as simple as pasting public Flickr links into one `photos/*.txt` file per open exhibit. The lobby aggregates every open exhibit in floor order, preserving file order within each. Korea samples up to two entries per orientation without replacement on each visit. Empty mounts are fine. The full gallery always includes the complete list.
- When opening a floor, check `floors`, `exhibits`, directory availability, travel, interaction targets and gallery labels in `game.js`. Adding a text file alone won't make a room playable. Reuse the shared Flickr handling in `flickr.js` and `museum.py`. Preserve automatic descriptions, intentional blanks and manual overrides.

## Verify changes

1. For visual work, install Pillow with `python3 -m pip install -r requirements.txt` if needed. Run `python3 museum.py` and check [the local preview](http://127.0.0.1:8000/). A generic static server misses live Flickr descriptions. Share a working preview link for visual review.
2. Test the affected paths in a browser. For shared gallery changes, open the same photo from the lobby, Korea gallery and wall. Check both orientations, captions, navigation and dismissal. For scene changes, walk the room, interact and ride the elevator back. Check narrow and wide layouts. Watch for stale scripts or mismatched sprite sheets in Safari.
3. For publishing changes, test `python3 museum.py --pages` in a clean working copy without an existing `_site/`. Check that new assets are included in the build. Keep generated `_site/` and `floor-photos/` out of Git. Use `--sync` to regenerate `flickr-cache.js` for static previews.
4. A push to `main` publishes through GitHub Actions and refreshes Flickr data. Only push when requested. Report what you verified and any checks you couldn't run.
