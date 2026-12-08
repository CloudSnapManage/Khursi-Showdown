extends Control

@onready var _arena: ArenaView2D = $Arena
@onready var _fighter_layer: Node2D = $Fighters
@onready var _views: Array[FighterView2D] = [$Fighters/PlayerOne, $Fighters/PlayerTwo]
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


func _physics_process(_delta: float) -> void:
	if not _active or _paused or _match.phase == &"finished":
		return
	var left := _read_player("p1_")
	var right := _read_player("p2_") if _local_two_player else _cpu.choose_input(_match)
	_match.step(left, right)
	_present()
	if _match.phase == &"finished":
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
	_views[1].configure(right)
	_views[1].modulate = Color("#b8dcff") if left.id == right.id else Color.WHITE
	_match.setup(left, right, _rules, _moves)
	_hud.configure(_match.fighters, local_two_player)
	_fighter_layer.show()
	_hud.show()
	_present()


func _preview_arena(arena: ArenaDefinition) -> void:
	_stage = arena
	_arena.configure(arena)


func _rematch() -> void:
	_start_match(_match.fighters[0].definition, _match.fighters[1].definition, _stage,
		_local_two_player, _difficulty)


func _return_to_selection() -> void:
	_active = false
	_paused = false
	_hud.hide()
	_fighter_layer.hide()
	_overlay.hide()
	_selection.show()
	_selection.focus_start()


func _toggle_pause() -> void:
	if not _active or _match.phase == &"finished":
		return
	_paused = not _paused
	if _paused:
		_overlay.show_pause(_local_two_player, _sound_enabled)
	else:
		_overlay.hide()


func _set_sound_enabled(enabled: bool) -> void:
	_sound_enabled = enabled
	_audio.set_sound_enabled(enabled)


func _present() -> void:
	var origin := Vector2((1280.0 - _rules.arena_width) * 0.5, _stage.floor_y)
	for slot in 2:
		_views[slot].present(_match.fighters[slot], origin)
	_hud.present(_match, _rules)


func _on_combat_event(event: StringName, actor: int, _target: int) -> void:
	var fighter: FighterState
	if actor >= 0:
		fighter = _match.fighters[actor]
	_audio.play_cue(event, fighter.definition if fighter != null else null)
	if event == &"round_start":
		_hud.show_move("FIGHT!", -1)
	elif fighter != null and fighter.active_move != null:
		var move := fighter.active_move
		if event == move.sound and move.animation in [&"super", &"launcher", &"sweep"]:
			_hud.show_move(move.display_name, actor)


func _read_player(prefix: String) -> Dictionary:
	return {
		&"direction": int(signf(Input.get_axis(prefix + "left", prefix + "right"))),
		&"crouch": Input.is_action_pressed(prefix + "crouch"),
		&"jump": Input.is_action_just_pressed(prefix + "jump"),
		&"punch": Input.is_action_just_pressed(prefix + "punch"),
		&"kick": Input.is_action_just_pressed(prefix + "kick"),
		&"grab": Input.is_action_just_pressed(prefix + "grab"),
		&"parry": Input.is_action_just_pressed(prefix + "parry"),
		&"super": Input.is_action_just_pressed(prefix + "super"),
	}
