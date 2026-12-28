# Moonlight Museum

Run `python3 museum.py` and open http://127.0.0.1:8000/ for automatic Flickr descriptions. Install Pillow with `python3 -m pip install -r requirements.txt` before starting the server to enable pixelated frames. Without Pillow the development server shows the original photos.

## Main lobby

Walk with A/D or left/right, jump with Space, W, or Up, or tap the floor to walk. Press E near the elevator or tap the doors to open the directory. Select Korea or Main Lobby to travel, or press Escape to cancel. The other three floors are placeholders. Their proposed themes are in the floors array in game.js.

The game uses a 1672 × 941 coordinate system matching assets/pixelated/hall/room-vitrines.png. The separate assets/pixelated/hall/6px/elevator.png sprite is anchored at the wall base (y = 726). CSS clips its two sliding panels inside the fixed casing. The 3 × 3 body sheet in assets/pixelated/resident.png uses 444 × 444 cells. A single matching head in assets/pixelated/resident-head.png stays fixed over every pose. Only the idle pose breathes. Read left to right, the first eight cells form a walk cycle and the last holds the idle pose. Each step covers four frames and advances with distance traveled. CSS mirrors the character when facing left.

## Korea

The 3344 × 941 room has three photo walls. The ceiling, windows, rails and floor reflections use assets/pixelated/korea/3px/observation-deck.png. The window clip in style.css exposes the panorama through the center pane of the sprite sheet. The Seoul panorama moves independently behind the glass. Walk right from the elevator and return to the far left to change floors. The first wall holds two stacked landscapes. Each remaining wall holds one large portrait. The wall sprite is assets/pixelated/korea/5px/photo-wall.png. Empty entries display numbered mounts. Press E in front of a filled frame or tap it to enlarge the photo. When both landscapes are filled, press E to highlight the top frame. Use ↑/↓ or W/S to move the arrow between frames, then E or Enter to open the photo. Walk, jump with Space or press Escape to cancel.

## Flickr photos

The Main Lobby’s **View All Photos** combines every open exhibit in floor order, preserving the order of links within each file. Paste one public Flickr URL per line in the exhibit’s text file and save as plain text.

- [Korea](photos/korea.txt) groups links under `Portrait` and `Landscape` headings. Each time you enter the Korea floor, the museum randomly selects up to two photos from each group for the walls. Unfilled frames stay empty. **View All Korea Photos** includes every photo in file order.

Use a public photo page such as `https://www.flickr.com/photos/toasterdoodle/54051312799/`, a share link such as `https://flic.kr/p/2qmk7bc`, or a direct staticflickr.com photo URL. Blank lines and lines beginning with # are ignored.

**Automatic descriptions on every floor** — Run `python3 museum.py` from this folder and open http://127.0.0.1:8000/. Save your links and refresh. The server reads the title and description from each public Flickr photo page by ID. A blank description stays blank. To override the text, use `link | Title | Caption` or `link | | Caption`. If Flickr is unavailable, the viewer tries saved metadata, then Flickr’s image service, which may omit descriptions.

**Floor photos** — The build downloads each Flickr preview once per photo ID and averages 12 × 12 pixel blocks for landscapes. Portraits are center-cropped and averaged onto an 86 × 133 grid so both frame sizes show 86 blocks across with the standard 1024px Flickr previews. Frames scale these small PNGs up with sharp edges. The gallery and enlarged viewer use the original Flickr URLs. Generated files in `floor-photos/` and `_site/` stay out of Git.

**GitHub Pages** — Push to `main` to refresh Flickr descriptions for every list in `photos/*.txt` and deploy the museum. The [Publish museum workflow](https://github.com/Toasterdoodle/photo-art-museum/actions/workflows/pages.yml) runs `python3 museum.py --pages` on a clean runner. It publishes the generated site without committing cache changes. Use **Run workflow** on `main` to refresh Flickr edits without a code change. If a link fails after three attempts, the previous deployment stays live. Check the build log for the photo ID, fix the link if necessary and rerun.

**Other static hosting or opening index.html directly** — Run `python3 museum.py --sync` after changing photo lists or Flickr descriptions. This exports all `photos/*.txt` lists and their metadata to `flickr-cache.js`. Include that file and the generated `floor-photos/` directory with the site. The original photos still need internet access. Browsers cannot read Flickr photo pages directly, so a plain static server cannot refresh descriptions on its own. The **Load korea.txt** button in file mode lets you preview another list using the exported descriptions.

Gallery thumbnails and the viewer preserve each photo’s original aspect ratio. Arrow keys browse the viewer and Escape closes it.

## Lobby art

The site uses full-size PNGs in `assets/pixelated/` with nearest-neighbor sampling and 2 × 2 blocks by default. The lobby uses average sampling for the statues, lanterns and façade (3 × 3 blocks) and nearest-neighbor sampling for the elevator (6 × 6 blocks). On the Korea floor, the deck and character use 3 × 3 blocks, and the photo wall and elevator use 5 × 5 blocks. The original PNGs remain at the corresponding paths directly under `assets/`.

The room, façade, lantern and six transparent sculpture sprites live in assets/pixelated/hall/. Replace any one PNG independently. Keep the same aspect ratio and transparent margins to retain alignment. The façade is rendered from its left half and mirrored around x = 836 to enforce exact symmetry. The sculpture positions and heights are in index.html under #sculptures. game.js draws stepped oval shadows beneath the lanterns and sculptures. Each image’s data-shadow-radius sets the horizontal radius in room pixels.

The unmirrored room-vitrines.png has four empty, lit niches. The #vase-cases layer places vase-case-wide.png in the outer niches and vase-case.png in the inner niches. Remove or hide individual images in index.html to leave those niches empty. The original room.png and mirrored room-symmetric.png are in `unused-art/hall/`.

The benches, side doors, balcony railings and upper display cases are part of room-vitrines.png. The older sprites are also in `unused-art/hall/`. The site build copies only artwork in `assets/pixelated/`. The central elevator handles navigation.
