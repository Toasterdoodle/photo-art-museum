# Moonlight Museum

Open index.html directly or serve this directory as a static site. No build or dependencies are required.

## Main lobby

Walk with A/D or left/right, jump with Space, W, or Up, or tap the floor to walk. Press E near the elevator or tap the doors to open the directory. Select Main Lobby or press Escape to exit. The three upper floors are placeholders. Their proposed themes are in the floors array in game.js.

The game uses a 1672 × 941 coordinate system matching assets/hall/room-vitrines.png. The separate assets/elevator.png sprite is anchored at the wall base (y = 726). CSS clips its two sliding panels inside the fixed casing. The eight walking poses in assets/resident.png read left to right across two rows. The render function compensates for the sheet margins. CSS mirrors the character when facing left.

## Gallery

Place web-ready photos in photos/ and edit collection.js. For example, replace the second entry with

```js
{ title: 'Cape Light', src: 'photos/coast.jpg', caption: 'Oregon, 2025' },
```

Gallery thumbnails crop to fill. The viewer preserves the full composition. Empty paths use sample illustrations from the original assets/lobby.png. Arrow keys browse the viewer and Escape closes it.

## Lobby art

The room, façade, lantern and six transparent sculpture sprites live in assets/hall/. Replace any one PNG independently. Keep the same aspect ratio and transparent margins to retain alignment. The façade is rendered from its left half and mirrored around x = 836 to enforce exact symmetry. The sculpture positions and heights are in index.html under #sculptures. game.js draws full-resolution shadows on the floor layer below the lanterns and sculptures. The contact shadows and lantern layout are in style.css.

The unmirrored room-vitrines.png has four empty, lit niches. The #vase-cases layer places vase-case-wide.png in the outer niches and vase-case.png in the inner niches. Remove or hide individual images in index.html to leave those niches empty. The original room.png and mirrored room-symmetric.png remain available.

The benches, side doors, balcony railings and upper display cases are part of room-vitrines.png. The older sprites remain available separately. The central elevator handles navigation.
