class_name MatchOverlay
extends Control

signal resume_requested
signal rematch_requested
signal selection_requested
signal sound_toggled(enabled: bool)

var _pause: Panel
var _result: Panel
var _pause_controls: Label
var _resume_button: Button
var _sound_button: Button
var _headline: Label
var _score: Label
var _summary: Label
var _rematch_button: Button


func _ready() -> void:
	GameUi.panel(self, Vector2.ZERO, Vector2(1280, 720), Color("#100d16ba"))
	_build_pause()
	_build_result()


func show_pause(local_two_player: bool, sound_enabled: bool) -> void:
	_pause.show()
	_result.hide()
	var controls := PackedStringArray([
		"P1   A / D move   ·   W jump   ·   S crouch",
		"J punch   ·   K kick   ·   L grab   ·   U parry   ·   I or Space super",
	])
	if local_two_player:
		controls.append("P2   Arrow keys   ·   1 punch   ·   2 kick   ·   3 grab   ·   4 parry   ·   5 super")
	controls.append("Hold away to block. Crouch + kick sweeps. Forward + kick launches.")
	_pause_controls.text = "\n".join(controls)
	_sound_button.set_pressed_no_signal(sound_enabled)
	_sound_button.text = "SOUND ON" if sound_enabled else "SOUND OFF"
	show()
	_resume_button.grab_focus()


func show_result(match_state: CombatMatch) -> void:
	_pause.hide()
	_result.show()
	var left := match_state.fighters[0].definition.display_name
	var right := match_state.fighters[1].definition.display_name
	var victor := left if match_state.winner == 0 else right
	_headline.text = victor.to_upper() + " TAKES THE KHURSI"
	_score.text = "%s   %d–%d   %s" % [left, match_state.round_wins[0], match_state.round_wins[1], right]
	var knockout := match_state.fighters[1 - match_state.winner].health <= 0.0
	_summary.text = "The final round ended in a knockout." if knockout else "The final round went to the clock."
	show()
	_rematch_button.grab_focus()


func _build_pause() -> void:
	_pause = GameUi.panel(self, Vector2(257, 153), Vector2(766, 414), GameUi.INK, GameUi.GOLD, 2, 10)
	GameUi.label(_pause, "CHAI BREAK", Vector2(26, 23), Vector2(714, 79),
		66, GameUi.PAPER, true, HORIZONTAL_ALIGNMENT_CENTER)
	_pause_controls = GameUi.label(_pause, "", Vector2(32, 110), Vector2(702, 124),
		17, GameUi.SOFT, false, HORIZONTAL_ALIGNMENT_CENTER)
	_pause_controls.add_theme_constant_override(&"line_spacing", 7)
	_resume_button = GameUi.button(_pause, "RESUME", Vector2(67, 270), Vector2(632, 51), true)
	_resume_button.pressed.connect(func(): resume_requested.emit())
	_sound_button = GameUi.button(_pause, "", Vector2(67, 332), Vector2(309, 42))
	_sound_button.toggle_mode = true
	_sound_button.toggled.connect(_on_sound_toggled)
	var back := GameUi.button(_pause, "FIGHTER SELECT", Vector2(390, 332), Vector2(309, 42))
	back.pressed.connect(func(): selection_requested.emit())


func _build_result() -> void:
	var paper := Color("#f1ddbb")
	var print_ink := Color("#2d1920")
	_result = GameUi.panel(self, Vector2(206, 152), Vector2(868, 416), paper, print_ink, 3, 4)
	GameUi.label(_result, "THE HIMALAYAN HERALD", Vector2(28, 17), Vector2(812, 53),
		44, print_ink, true, HORIZONTAL_ALIGNMENT_CENTER)
	GameUi.panel(_result, Vector2(34, 80), Vector2(800, 2), print_ink)
	_headline = GameUi.label(_result, "", Vector2(30, 98), Vector2(808, 97),
		56, print_ink, true, HORIZONTAL_ALIGNMENT_CENTER)
	_score = GameUi.label(_result, "", Vector2(30, 199), Vector2(808, 50),
		31, print_ink, true, HORIZONTAL_ALIGNMENT_CENTER)
	_summary = GameUi.label(_result, "", Vector2(30, 250), Vector2(808, 33),
		18, print_ink, false, HORIZONTAL_ALIGNMENT_CENTER)
	_rematch_button = GameUi.button(_result, "REMATCH", Vector2(65, 318), Vector2(362, 58), true)
	_rematch_button.pressed.connect(func(): rematch_requested.emit())
	var back := GameUi.button(_result, "FIGHTER SELECT", Vector2(441, 318), Vector2(362, 58))
	back.pressed.connect(func(): selection_requested.emit())


func _on_sound_toggled(enabled: bool) -> void:
	_sound_button.text = "SOUND ON" if enabled else "SOUND OFF"
	sound_toggled.emit(enabled)
