extends Control

const UNITS_TO_METRES := 0.01

@onready var _arena: ArenaView3D = $Arena
@onready var _fighter_layer: Node3D = $Fighters
@onready var _views: Array[FighterView3D] = [$Fighters/PlayerOne, $Fighters/PlayerTwo]
@onready var _sky_throw_impact: SkyThrowImpact3D = $Fighters/SkyThrowImpact
@onready var _camera: FightCamera3D = $Camera
@onready var _hud: MatchHud = $Hud
@onready var _selection: SelectionScreen = $Selection
@onready var _overlay: MatchOverlay = $Overlay
@onready var _audio: CombatAudio = $CombatAudio

var _rules: MatchRules
var _stage: ArenaDefinition
var _moves: Dictionary[StringName, MoveDefinition]
var _match := CombatMatch.new()
var _cpu := CombatCpu.new()
var _active := false
var _paused := false
var _local_two_player := false
var _difficulty := 1
var _sound_enabled := true


func _ready() -> void:
	theme = GameUi.make_theme()
	var roster := ContentCatalog.fighters()
	var arenas := ContentCatalog.arenas()
	_moves = ContentCatalog.moves()
	_rules = load("res://rules/default.tres") as MatchRules
	_audio.configure(load("res://audio/combat_sounds.tres") as SoundBank)
	if roster.is_empty() or arenas.is_empty() or _rules == null or not _has_required_moves():
		push_error("Check res://characters, res://arenas, res://moves and res://rules/default.tres.")
		GameUi.label(self, "GAME CONTENT COULD NOT LOAD", Vector2(0, 303), Vector2(1280, 112),
			56, GameUi.GOLD, true, HORIZONTAL_ALIGNMENT_CENTER)
		return

	_match.combat_event.connect(_on_combat_event)
	_selection.match_requested.connect(_start_match)
	_selection.arena_selected.connect(_preview_arena)
	_hud.pause_requested.connect(_toggle_pause)
	_overlay.resume_requested.connect(_toggle_pause)
	_overlay.rematch_requested.connect(_rematch)
	_overlay.selection_requested.connect(_return_to_selection)
	_overlay.sound_toggled.connect(_set_sound_enabled)
	_selection.configure(roster, arenas, _moves[&"super"])
	_selection.focus_start()


func _physics_process(delta: float) -> void:
	if not _active or _paused or _match.phase == &"finished":
		return
	var left := _read_player("p1_")
	var right := _read_player("p2_") if _local_two_player else _cpu.choose_input(_match)
	_match.step(left, right)
	_present(delta)
	if _match.phase == &"finished":
		_sky_throw_impact.clear()
		_overlay.show_result(_match)


func _unhandled_input(event: InputEvent) -> void:
	if _active and event.is_action_pressed(&"pause_match") and not event.is_echo():
		_toggle_pause()
		get_viewport().set_input_as_handled()


func _has_required_moves() -> bool:
	for id in ContentCatalog.REQUIRED_MOVES:
		if not _moves.has(id):
			return false
	return true


func _start_match(
	left: FighterDefinition, right: FighterDefinition, arena: ArenaDefinition,
	local_two_player: bool, difficulty: int
) -> void:
	_local_two_player = local_two_player
	_difficulty = difficulty
	_active = true
	_paused = false
	_selection.hide()
	_overlay.hide()
	_preview_arena(arena)
	_cpu.setup(difficulty)
	_views[0].configure(left)
	_views[1].configure(right, left.id == right.id)
	_sky_throw_impact.clear()
	_match.setup(left, right, _rules, _moves)
	_hud.configure(_match.fighters, local_two_player)
	_fighter_layer.process_mode = Node.PROCESS_MODE_INHERIT
	_fighter_layer.show()
	_hud.show()
	_present(0.0, true)


func _preview_arena(arena: ArenaDefinition) -> void:
	_stage = arena
	_arena.configure(arena)
	_camera.show_overview(arena.floor_height)


func _rematch() -> void:
	_start_match(_match.fighters[0].definition, _match.fighters[1].definition, _stage,
		_local_two_player, _difficulty)


func _return_to_selection() -> void:
	_active = false
	_paused = false
	_hud.hide()
	_sky_throw_impact.clear()
	_fighter_layer.hide()
	_fighter_layer.process_mode = Node.PROCESS_MODE_DISABLED
	_camera.show_overview(_stage.floor_height)
	_overlay.hide()
	_selection.show()
	_selection.focus_start()


func _toggle_pause() -> void:
	if not _active or _match.phase == &"finished":
		return
	_paused = not _paused
	if _paused:
		_fighter_layer.process_mode = Node.PROCESS_MODE_DISABLED
		_overlay.show_pause(_local_two_player, _sound_enabled, _match.fighters[0].definition)
	else:
		_fighter_layer.process_mode = Node.PROCESS_MODE_INHERIT
		_overlay.hide()


func _set_sound_enabled(enabled: bool) -> void:
	_sound_enabled = enabled
	_audio.set_sound_enabled(enabled)


func _present(delta: float, immediate: bool = false) -> void:
	var origin := _combat_origin()
	for slot in 2:
		_views[slot].present(_match.fighters[slot], origin, UNITS_TO_METRES)
	_camera.frame_fight(_views[0].position, _views[1].position, delta, immediate, _match.sky_throw_target)
	_sky_throw_impact.present(delta)
	_hud.present(_match, _rules)


func _combat_origin() -> Vector3:
	return Vector3(-_rules.arena_width * UNITS_TO_METRES * 0.5, _stage.floor_height, 0.0)


func _on_combat_event(event: StringName, actor: int, target: int) -> void:
	var fighter: FighterState
	if actor >= 0:
		fighter = _match.fighters[actor]
	_audio.play_cue(event, fighter.definition if fighter != null else null)
	if event == &"hit" and target >= 0:
		_views[target].play_feedback(&"hit", _match.fighters[target].facing)
	elif actor >= 0 and event in [&"block", &"parry"]:
		_views[actor].play_feedback(event, fighter.facing)
	if event == &"round_start":
		_hud.show_move("FIGHT!", -1)
	elif event == &"critique_release":
		_hud.show_move("“Big promises. No proof!”", actor)
	elif event == &"sky_throw_grab":
		_hud.show_move(_match.move_for(fighter, &"super").display_name, actor)
	elif event == &"sky_throw_launch":
		_views[actor].play_feedback(event, fighter.facing)
	elif event == &"sky_throw_whiff":
		_hud.show_move("SKY THROW MISSED", actor)
	elif event == &"sky_throw_impact":
		var victim := _match.fighters[target]
		_sky_throw_impact.burst(_combat_origin() + Vector3.RIGHT * victim.x * UNITS_TO_METRES)
		_camera.shake_impact()
		_audio.play_cue(&"hurt", victim.definition)
	elif fighter != null and fighter.active_move != null:
		var move := fighter.active_move
		if event == move.sound and fighter.move_key in [&"super", &"launcher", &"sweep"]:
			_hud.show_move(move.display_name, actor)
			if fighter.move_key == &"super" and not move is SoundWaveMove:
				_views[actor].play_feedback(&"super", fighter.facing)


func _read_player(prefix: String) -> Dictionary:
	var reporter_layout := prefix == "p1_" and _match.fighters[0].definition.special_on_w
	var jump_action := "p1_reporter_jump" if reporter_layout else prefix + "jump"
	var super_action := "p1_reporter_super" if reporter_layout else prefix + "super"
	return {
		&"direction": int(signf(Input.get_axis(prefix + "left", prefix + "right"))),
		&"crouch": Input.is_action_pressed(prefix + "crouch"),
		&"jump": Input.is_action_just_pressed(jump_action),
		&"punch": Input.is_action_just_pressed(prefix + "punch"),
		&"kick": Input.is_action_just_pressed(prefix + "kick"),
		&"grab": Input.is_action_just_pressed(prefix + "grab"),
		&"parry": Input.is_action_just_pressed(prefix + "parry"),
		&"super": Input.is_action_just_pressed(super_action),
	}
