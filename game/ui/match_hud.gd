class_name MatchHud
extends Control

signal pause_requested

var _names: Array[Label] = []
var _portraits: Array[TextureRect] = []
var _health_bars: Array[ProgressBar] = []
var _meter_bars: Array[ProgressBar] = []
var _meter_labels: Array[Label] = []
var _round_labels: Array[Label] = []
var _combo_labels: Array[Label] = []
var _clock: Label
var _banner: Label
var _banner_panel: Panel
var _spotlight: Label
var _spotlight_frames := 0
var _local_two_player := false


func _ready() -> void:
	for slot in 2:
		_build_side(slot)
	GameUi.panel(self, Vector2(583, 15), Vector2(114, 81), GameUi.INK, GameUi.LINE, 1, 7)
	_clock = GameUi.label(self, "", Vector2(587, 12), Vector2(106, 82),
		72, GameUi.PAPER, true, HORIZONTAL_ALIGNMENT_CENTER)
	var pause_button := GameUi.button(self, "PAUSE", Vector2(589, 105), Vector2(102, 31))
	pause_button.focus_mode = Control.FOCUS_NONE
	pause_button.pressed.connect(func(): pause_requested.emit())
	_banner_panel = GameUi.panel(self, Vector2(337, 165), Vector2(606, 103),
		Color("#180f19ed"), GameUi.GOLD, 2, 6)
	_banner = GameUi.label(_banner_panel, "", Vector2(12, 1), Vector2(582, 101),
		76, GameUi.PAPER, true, HORIZONTAL_ALIGNMENT_CENTER)
	_spotlight = GameUi.label(self, "", Vector2(336, 144), Vector2(608, 58),
		45, GameUi.GOLD, true, HORIZONTAL_ALIGNMENT_CENTER)
	_spotlight.add_theme_color_override(&"font_outline_color", GameUi.INK)
	_spotlight.add_theme_constant_override(&"outline_size", 10)


func configure(fighters: Array[FighterState], local_two_player: bool) -> void:
	_local_two_player = local_two_player
	for slot in 2:
		var fighter := fighters[slot].definition
		var role := "1P" if slot == 0 else ("2P" if local_two_player else "CPU")
		_names[slot].text = fighter.display_name.to_upper() + "  ·  " + role
		_portraits[slot].texture = fighter.portrait
	_spotlight_frames = 0


func present(match_state: CombatMatch, rules: MatchRules) -> void:
	var time_left := ceili(float(match_state.timer_frames) / CombatMatch.TICKS_PER_SECOND)
	_clock.text = "%02d" % time_left
	var clock_color := GameUi.LEFT if time_left <= 10 else GameUi.PAPER
	if _clock.get_theme_color(&"font_color") != clock_color:
		_clock.add_theme_color_override(&"font_color", clock_color)
	for slot in 2:
		var fighter := match_state.fighters[slot]
		_health_bars[slot].value = fighter.health / fighter.definition.max_health
		var wins := match_state.round_wins[slot]
		_round_labels[slot].text = "● ".repeat(wins) + "○ ".repeat(maxi(0, rules.rounds_to_win - wins))
		_combo_labels[slot].text = "%d HITS" % fighter.combo if fighter.combo > 1 else ""
		var super_move := match_state.move_for(fighter, &"super")
		if fighter.has_sky_throw() or super_move.cooldown_frames > 0:
			_present_cooldown(fighter, super_move, slot)
		else:
			_meter_bars[slot].value = fighter.meter / rules.meter_max
			_meter_labels[slot].text = "SHAKTI READY" if fighter.meter >= super_move.meter_cost else "SHAKTI"

	_banner_panel.visible = match_state.phase in [&"intro", &"round_over"]
	if match_state.phase == &"intro":
		_banner.text = "ROUND %d" % match_state.round_number
	elif match_state.phase == &"round_over":
		if match_state.round_winner < 0:
			_banner.text = "DRAW"
		else:
			var knockout := match_state.fighters[1 - match_state.round_winner].health <= 0.0
			_banner.text = "KNOCKOUT" if knockout else "TIME"

	_spotlight.visible = match_state.phase == &"fighting" and _spotlight_frames > 0
	_spotlight_frames = maxi(0, _spotlight_frames - 1)


func _present_cooldown(fighter: FighterState, move: MoveDefinition, slot: int) -> void:
	var remaining := fighter.special_cooldown_frames
	var total := maxi(1, fighter.special_cooldown_total_frames)
	_meter_bars[slot].value = 1.0 - float(remaining) / total
	var seconds := ceilf(remaining * 10.0 / CombatMatch.TICKS_PER_SECOND) / 10.0
	var status := "READY" if remaining == 0 else "%.1fs" % seconds
	var key := ""
	if slot == 0:
		key = " [W]" if fighter.definition.special_on_w else " [I]"
	elif _local_two_player:
		key = " [5]"
	_meter_labels[slot].text = "%s%s  ·  %s" % [move.display_name.to_upper(), key, status]


func show_move(move_name: String, actor: int) -> void:
	_spotlight.text = move_name.to_upper()
	var color := GameUi.GOLD
	if actor >= 0:
		color = GameUi.LEFT if actor == 0 else GameUi.RIGHT
	_spotlight.add_theme_color_override(&"font_color", color)
	_spotlight_frames = 65


func _build_side(slot: int) -> void:
	var left := slot == 0
	var at := Vector2(24 if left else 712, 18)
	var color := GameUi.LEFT if left else GameUi.RIGHT
	var align := HORIZONTAL_ALIGNMENT_LEFT if left else HORIZONTAL_ALIGNMENT_RIGHT
	var panel := GameUi.panel(self, at, Vector2(544, 95), GameUi.INK, GameUi.LINE, 1, 7)
	var text_x := 75 if left else 15
	_portraits.append(GameUi.picture(panel, Vector2(8 if left else 474, 7), Vector2(61, 80)))
	_names.append(GameUi.label(panel, "", Vector2(text_x, 3), Vector2(454, 34),
		31, color, true, align))
	_health_bars.append(_bar(panel, Vector2(text_x, 40), Vector2(454, 18), color, not left))
	_round_labels.append(GameUi.label(panel, "", Vector2(text_x, 64), Vector2(454, 24), 17, color, false, align))
	_combo_labels.append(GameUi.label(self, "", at + Vector2(0, 94), Vector2(544, 42), 37, color, true, align))

	var meter := GameUi.panel(self, Vector2(24 if left else 915, 663), Vector2(341, 44),
		GameUi.INK, GameUi.LINE, 1, 5)
	_meter_labels.append(GameUi.label(meter, "SHAKTI", Vector2(10, 0), Vector2(321, 25), 24, GameUi.GOLD, true, align))
	_meter_bars.append(_bar(meter, Vector2(10, 29), Vector2(321, 7), GameUi.GOLD, not left))


func _bar(parent: Control, at: Vector2, dimensions: Vector2, color: Color, reversed: bool) -> ProgressBar:
	var bar := ProgressBar.new()
	bar.mouse_filter = MOUSE_FILTER_IGNORE
	bar.show_percentage = false
	bar.max_value = 1.0
	bar.step = 0.0
	if reversed:
		bar.fill_mode = ProgressBar.FILL_END_TO_BEGIN
	bar.add_theme_stylebox_override(&"background", GameUi.box(Color("#452f3c"), Color.TRANSPARENT, 0, 2))
	bar.add_theme_stylebox_override(&"fill", GameUi.box(color, Color.TRANSPARENT, 0, 2))
	GameUi.place(parent, bar, at, dimensions)
	return bar
