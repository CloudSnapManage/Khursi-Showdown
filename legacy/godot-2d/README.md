# Sansad Showdown Nepal in Godot

Open [project.godot](project.godot) in **Godot 4.5 or newer** and press **F5**. This checkout also has a separate browser game at [the original browser game](../web/index.html).

From the repository root, use these commands to import the assets and launch the native game.

```sh
godot --headless --editor --import --path legacy/godot-2d
godot --path legacy/godot-2d
```

## Play

Pick **VS CPU** or **Local 2P**, select both fighters and choose an arena. VS CPU has three difficulty levels. The default match takes two round wins. Each round has a 60-second clock and goes to the fighter with the higher remaining health percentage at timeout. Draws replay without awarding a point. The Himalayan Herald shows the result with buttons for a rematch or fighter select.

| Action | Player 1 | Player 2 |
| --- | --- | --- |
| Move, jump, crouch | A / D, W, S | ← / →, ↑, ↓ |
| Punch, kick, grab | J, K, L | 1, 2, 3 |
| Parry, SHAKTI super | U, I or Space | 4, 5 |
| Pause | Esc or P | Esc or P |

Hold away from the opponent to guard. A grab beats guard. Crouch and kick to sweep, or move forward and kick to launch. Punches can chain on hit. Land attacks to charge SHAKTI and spend it on your fighter’s named super. The pause screen has the controls and a sound toggle.

## Edit the game in the Inspector

| Change | Resource |
| --- | --- |
| Fighter name, team, stats, portrait and per-move overrides | [Satta Saab’s fighter.tres](characters/satta/fighter.tres) and the equivalent file in each fighter folder |
| Fighter animations | [Satta Saab’s frames.tres](characters/satta/visuals/frames.tres) and the equivalent SpriteFrames resource for each fighter |
| Timing, damage, hit range, knockback and meter for an individual move | A shared [move](moves/kick.tres) or a fighter’s [move override](characters/satta/moves/super.tres) |
| Arena image and floor height | [Sansad Bhawan’s arena.tres](arenas/sansad/arena.tres) and the equivalent file for each arena |
| Round length, wins needed, spawn spacing, gravity and guard chip | [default.tres](rules/default.tres) |
| Default sounds and their variants | [combat_sounds.tres](audio/combat_sounds.tres) |

### Add a fighter

1. Create a folder under `characters/`. Save a copy of an existing `FighterDefinition` as `fighter.tres` in it and give it a unique `id`. The roster sorts by `sort_order` and then by ID.
2. Assign a portrait and a `SpriteFrames` resource from the new folder. Set `sprite_offset` so a frame’s feet line up with the arena floor. The bundled frames face right and the game flips them for the other side.
3. Add individual `MoveDefinition` resources to the fighter’s `moves` dictionary. A slot with no override uses its shared definition under `moves/`. For example, assign a custom resource under the `super` key and keep its meter cost within the match’s `meter_max`.
4. Import sound files into the fighter’s `audio/` folder. In `fighter.tres`, add an `AudioCue` to `sounds` under an event such as `intro`, `super`, `hurt` or `win`. Fill `clips` with one or more streams and set volume and pitch. Playback picks one clip for each event and uses the shared sound bank when the fighter has no clips for that event.
5. Run the project again. Fighters and arenas are discovered from `characters/<id>/fighter.tres` and `arenas/<id>/arena.tres` when the game starts. Use Godot’s **Export all resources** option to include dynamically discovered packs in an export.

The eight starter packs include editable sprites and portraits from the Nepal browser game and original synthesized placeholder sounds. Satta Saab’s `intro` cue has two variants to demonstrate how to add alternatives. The common event names are `intro`, `round_start`, `round_end`, `punch`, `kick`, `grab`, `super`, `jump`, `hit`, `hurt`, `block`, `parry`, `ko` and `win`. A move can use a custom sound key through its `sound` field.

## Adapt the presentation to 3D

- [CombatMatch](combat/combat_match.gd), [FighterState](combat/fighter_state.gd) and [CombatCpu](combat/combat_cpu.gd) run the fight at 60 ticks per second. The match accepts player or CPU input dictionaries and resolves motion, hit ranges, damage, meter and round outcomes without scene nodes.
- [main.gd](main.gd) routes input to the simulation and sends the resulting state to the HUD and character views. Combat emits `combat_event(cue, actor, target)` for sounds and effects. Fighter slots are `0` and `1`, with `-1` used when an event has no actor or target.
- [FighterView2D](presentation/fighter_view_2d.gd) renders `x`, `height`, `facing`, `pose` and `attack_progress`. Its drawing origin is the arena floor. To render the same side-on fight in 3D, map `x` and positive `height` to world X and Y at a fixed Z. Choose a units-to-metres scale, flip orientation from `facing` and drive an `AnimationPlayer` from `pose` and attack progress. Retain the match state as the authority for positioning and contacts.
- [ArenaView2D](presentation/arena_view_2d.gd) draws the stage art. A 3D scene can provide the floor origin, camera and lighting. [main.tscn](main.tscn) is where the two fighter views and arena view are wired to the game.

## FightKaro reference

The live game starts at a fighter and arena selector. A guest CPU match shows two health bars, round markers, a 60-second clock, SHAKTI meters and on-hit callouts over a side-on arena with 3D fighters. The guide documents directional attacks, chains, grounded hold-back guard and meter-powered supers. [Live game](https://fightkaro.com/) · [How to Play](https://fightkaro.com/how-to-play.html)

FightKaro also offers friend rooms, ranked matches, a daily challenge and Operation Kohinoor, where defeating bosses unlocks them as playable fighters. Deccan Herald describes its in-fight news commentary and newspaper verdict screen. Reddit’s indexed post titles corroborate a boss win and interest in friend matches. Full thread text was unavailable. [FightKaro FAQ](https://fightkaro.com/faq.html) · [Fighters](https://fightkaro.com/fighters.html) · [Deccan Herald](https://www.deccanherald.com/india/literally-fight-as-indian-politicians-fightkaro-a-new-political-satire-game-gaining-traction-on-social-media-4205714) · [Reddit boss win](https://www.reddit.com/r/TeenIndia/comments/1xmytf2/beat_mbapu_1v1/) · [Reddit friend match](https://www.reddit.com/r/IndianTeenagers/comments/1xtldej/need_of_a_person_playing_together_saansaad/)

This scaffold covers the local match loop with the Nepal roster, three 2D backdrops and shared keyboard controls.
