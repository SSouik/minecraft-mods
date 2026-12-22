# Cooper-City-Core/packs/RP/textures/blocks

**What:** Block textures (16x16 except the big TV screens): materials (`wood_*`, `fabric_*`, `cushion_*`, `plastic_black`, `metal_*`, `glass_dark`, `led_*`, `keyboard*`, `controller`, `rgb_glow`) and screens (`screen_off`, `tv_show`, the multi-block TV screens `screen_off_<size>` / `tv_show_<size>` (32x16, 64x32, 64x64, picture in the top-left), `pc_game`, `phone_*`, `tablet_*`).

- Materials tile: models map each face to a same-sized window of the texture.
- Screens: the picture is only inside the window the model uses (TV 14x8 at 1,4; PC 16x10 at 0,3; phone 8x14 at 4,1; tablet 16x12 at 0,2).
- Regenerate with `../../../../art/make-textures.mjs`; don't hand-edit.
