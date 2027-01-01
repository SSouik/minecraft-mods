# Cooper-City-Town/packs/BP/blocks

**What:** One JSON per kit block (format 1.26.60): a full cube with the custom component `furn:build_kit` (Core's `src/buildkits.ts`). `furn:kit_<id>` builds the blueprint `<id>` in Core's `src/blueprints/`. Their textures are in Core. Since 2026-12-25 the kit items no longer place these blocks (see `../items/AGENTS.md`); they stay so kit blocks already standing in a world still build when tapped. Since 2027-01-01 also the street pieces (asphalt, road, road_centre_line, crosswalk, sidewalk: full blocks with `furn:road_join`; street_lamp, traffic_light, stop_sign, speed_limit_sign, street_name_sign: multi-block, one model per `furn:cell`); see "Streets" in `../../../AGENTS.md`.
**Why:** Ready-made buildings for the kids' Cooper City town (2026-12-23), in their own add-on like every room.

## Related

- `Cooper-City-Town/AGENTS.md`, and `Cooper-City-Core/AGENTS.md` ("Rooms")
