<!-- create-blender-model brain v2 -->
# Modelling house style

## Defaults
- tier: high                     # high | showcase; user asked "medium to high": aim for the lower-to-middle of the High triangle band unless the brief needs more
- look: smooth                   # default smooth; a reference supplied for a task, and its instructions, take priority
- units: metres, Z up, origin at base centre
- export: glb, uncompressed
- target: PlayPad web games (three.js r147 in the browser, incl. iPad; Cloudflare Pages 25 MiB file limit)
- draft renderer: workbench
- draft camera: copy reference; else angle 325, elevation 18, lens 70
- studio: bright                 # bright (studio_bright) | dim (studio)
- naming: <name>_model.py, objects in PascalCase

## Limits
- fix-up jobs per pass: 2

## Use
- default use: interactive       # static | interactive
