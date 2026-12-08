# Sansad Showdown Nepal in 3D

Open [project.godot](project.godot) in Godot 4.7 and press **F5**. The project contains the fighter models, arena scenes, animations and audio.

From the repository root, the installed Godot Mono executable can also import and launch the project.

```sh
godot-mono --headless --editor --import --path godot-3d-animation-library
godot-mono --path godot-3d-animation-library
```

## Play

The fight follows the [2D Godot game](../godot/README.md). Pick **VS CPU** or **Local 2P**, choose two fighters and an arena, then press **FIGHT!**. The first fighter to win two rounds takes the match. Each round has a 60-second clock.

| Action | Player 1 | Player 2 |
| --- | --- | --- |
| Move, jump, crouch | A / D, W, S | ← / →, ↑, ↓ |
| Punch, kick, grab | J, K, L | 1, 2, 3 |
| Parry, SHAKTI super | U, I or Space | 4, 5 |
| Pause | Esc or P | Esc or P |

Hold away from your opponent to guard. Grab beats guard. Crouch and kick to sweep, or move forward and kick to launch. Hits fill SHAKTI, which you can spend on your fighter’s signature move. The pause screen includes a sound toggle and the keyboard controls.

For Shah Sahab, the super button uses **Sky Throw**. Get close to the opponent and press **I** or **Space** as Player 1, or **5** as Player 2. The HUD displays the six-second cooldown after a throw and the 0.8-second cooldown after a miss.

Select **Tamang Miss** to play the field reporter. Press **W** or **I** as Player 1 to use **Fact Check**, and **Space** to jump. Player 2 uses **5** for Fact Check and **↑** to jump. Her shout is ready when the round starts. Sound waves travel forward from her microphone, damaging and pushing back opponents they reach. The HUD counts down five seconds between uses. Hold away to guard or jump over the wave.

On fighter selection, choose a player tab and open **Preview animation** to play any of the 46 clips from Quaternius’s Universal Animation Library on that fighter. During a fight, press punch for a jab, or hold forward and punch for a cross. The pack also supplies the walk, jump, hit reaction and victory dance.

## Edit the 3D game

- Each fighter’s `fighter.tres` holds their stats, portrait, model scene, model scale and offset, signature clip, move overrides and sound cues. For example, see [Satta Saab’s fighter definition](characters/satta/fighter.tres).
- Each `model.tscn` contains the fighter’s meshes, articulated joints, outfits, accessories and an AnimationPlayer. Open the model scene to preview poses or replace individual meshes. Satta Saab’s scene attaches his sculpted head and tailored outfit to the shared fighter rig. [Satta Saab’s model](characters/satta/model.tscn)
- The shared library maps named poses to editable clips. Attack playback follows the fixed simulation clock. The 46 retargeted clips are under `presentation/animations/quaternius_standard/`. Tamang Miss’s microphone, clothing and facial animation are in her character pack. [Shared animation library](presentation/animations/fighter_animations.tres) · [Tamang Miss’s model](characters/tamang_miss/model.tscn)
- Each arena’s `arena.tres` points to a `PackedScene` with editable geometry and lighting. Floor height controls where fighters stand and where the camera aims. [Sansad Bhawan](arenas/sansad/arena.tres) · [Maitighar Mandala](arenas/maitighar/arena.tres) · [Pokhara Lakeside](arenas/pokhara/arena.tres)
- Tune shared attacks in `moves/`, round and meter rules in `rules/default.tres`, and default sound events in `audio/combat_sounds.tres`. A fighter’s `audio/` clips can be assigned to individual events in their definition. Multiple clips on one cue play as random variants. [Match rules](rules/default.tres) · [Shared audio](audio/combat_sounds.tres)

To replace a fighter, assign a scene with a `Node3D` root at the feet and a neutral forward direction of +Z. A custom child AnimationPlayer can provide the same named poses, including an `idle` clip. Set `super_animation` to its signature clip name. Adjust `model_scale` and `model_offset` to line up the visual rig with the combat dimensions. For custom moves, use the move definition’s animation name to select a clip. The bundled humanoid rig can use the shared library through its existing joint paths.

To add a fighter or arena, create a folder under `characters/` or `arenas/`, include a `fighter.tres` or `arena.tres`, and give its definition a unique ID. Godot discovers those packs on launch. Use **Export all resources** if you export the project so the packs travel with the build.

## Game structure

The combat simulation runs at 60 ticks per second and handles movement, hits, signature moves, CPU decisions, meter and round results. One hundred combat units equal one metre in the 3D world. Position becomes world X and jump height becomes world Y. The fighters stay on the same Z plane. [Combat scripts](combat/) · [Scene controller](main.gd)

[FighterView3D](presentation/fighter_view_3d.gd) applies the simulation pose and attack progress to the model. [FightCamera3D](presentation/fight_camera_3d.gd) frames both fighters from the side. Combat events drive hit feedback and the same fighter audio cues. The gameplay controller makes the hit and timing decisions even when a model or animation is changed.
