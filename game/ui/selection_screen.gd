class_name SelectionScreen
extends Control

signal match_requested(
	left: FighterDefinition, right: FighterDefinition, arena: ArenaDefinition,
	local_two_player: bool, difficulty: int
)
signal arena_selected(arena: ArenaDefinition)

var _roster: Array[FighterDefinition]
var _arenas: Array[ArenaDefinition]
var _default_super: MoveDefinition
var _picks: Array[int] = [0, 1]
var _active_slot := 0
var _local_two_player := false
var _roster_buttons: Array[Button] = []
var _slot_buttons: Array[Button] = []
var _mode_buttons: Array[Button] = []
var _portraits: Array[TextureRect] = []
var _model_previews: Array[FighterPreview3D] = []
var _fighter_names: Array[Label] = []
var _fighter_styles: Array[Label] = []
var _supers: Array[Label] = []
var _arena_menu: OptionButton
var _arena_note: Label
var _difficulty_menu: OptionButton
var _difficulty_label: Label
var _animation_menu: OptionButton
var _first_controls: Label
var _second_controls: Label
var _controls_note: Label
var _fight_button: Button


func configure(
	roster: Array[FighterDefinition], arenas: Array[ArenaDefinition], default_super: MoveDefinition
) -> void:
	_roster = roster
	_arenas = arenas
	_default_super = default_super
	_picks[1] = mini(1, _roster.size() - 1)
	_build()
	_refresh()
	_set_arena(0)


func focus_start() -> void:
	_fight_button.grab_focus()


func _build() -> void:
	GameUi.panel(self, Vector2.ZERO, Vector2(1280, 720), Color("#170f1bde"))
	GameUi.panel(self, Vector2.ZERO, Vector2(1280, 126), GameUi.INK)
	GameUi.panel(self, Vector2(52, 123), Vector2(1176, 2), GameUi.LINE)
	GameUi.label(self, "SANSAD SHOWDOWN", Vector2(48, 14), Vector2(650, 95), 86, GameUi.PAPER, true)
	GameUi.label(self, "NEPAL", Vector2(644, 47), Vector2(150, 54), 41, GameUi.GOLD, true)
	for index in 2:
		var caption := "VS CPU" if index == 0 else "LOCAL 2P"
		var mode := GameUi.button(self, caption, Vector2(940 + index * 147, 42), Vector2(140, 48))
		mode.toggle_mode = true
		mode.pressed.connect(_set_mode.bind(index == 1))
		_mode_buttons.append(mode)

	GameUi.label(self, "SELECT YOUR FIGHTERS", Vector2(52, 144), Vector2(680, 48), 44, GameUi.PAPER, true)
	for index in 2:
		var tab := GameUi.button(self, "", Vector2(52 + index * 203, 198), Vector2(196, 40))
		tab.toggle_mode = true
		tab.pressed.connect(_select_slot.bind(index))
		_slot_buttons.append(tab)
		_build_preview(index)

	_animation_menu = OptionButton.new()
	_animation_menu.fit_to_longest_item = false
	_animation_menu.allow_reselect = true
	_animation_menu.get_popup().max_size = Vector2i(360, 384)
	_animation_menu.tooltip_text = "Play an animation on the selected fighter."
	_animation_menu.item_selected.connect(_preview_animation)
	GameUi.place(self, _animation_menu, Vector2(471, 198), Vector2(241, 40))

	var roster_scroll := ScrollContainer.new()
	roster_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	roster_scroll.follow_focus = true
	GameUi.place(self, roster_scroll, Vector2(52, 254), Vector2(686, 304))
	var grid := GridContainer.new()
	grid.columns = 5 if _roster.size() > 8 else 4
	var tile_width := 124.0 if grid.columns == 5 else 158.0
	grid.add_theme_constant_override(&"h_separation", 10)
	grid.add_theme_constant_override(&"v_separation", 10)
	roster_scroll.add_child(grid)
	for index in _roster.size():
		var fighter := _roster[index]
		var tile := Button.new()
		tile.custom_minimum_size = Vector2(tile_width, 140)
		tile.toggle_mode = true
		tile.tooltip_text = fighter.description
		tile.pressed.connect(_pick_fighter.bind(index))
		grid.add_child(tile)
		var portrait := GameUi.picture(tile, Vector2(7, 6), Vector2(tile_width - 14, 101))
		portrait.texture = fighter.portrait
		GameUi.label(tile, fighter.display_name.to_upper(), Vector2(5, 106), Vector2(tile_width - 10, 30),
			23 if grid.columns == 5 else 25, GameUi.PAPER, true, HORIZONTAL_ALIGNMENT_CENTER)
		_roster_buttons.append(tile)

	GameUi.label(self, "ARENA", Vector2(777, 435), Vector2(260, 27), 26, GameUi.SOFT, true)
	_arena_menu = OptionButton.new()
	GameUi.place(self, _arena_menu, Vector2(777, 466), Vector2(451, 46))
	for arena in _arenas:
		_arena_menu.add_item(arena.display_name)
	_arena_menu.item_selected.connect(_set_arena)
	_arena_note = GameUi.label(self, "", Vector2(780, 516), Vector2(444, 36), 14, GameUi.SOFT)
	_arena_note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_arena_note.max_lines_visible = 2

	_difficulty_label = GameUi.label(self, "CPU LEVEL", Vector2(777, 554), Vector2(150, 40), 26, GameUi.SOFT, true)
	_difficulty_menu = OptionButton.new()
	for difficulty in ["Easy", "Normal", "Hard"]:
		_difficulty_menu.add_item(difficulty)
	_difficulty_menu.select(1)
	GameUi.place(self, _difficulty_menu, Vector2(926, 553), Vector2(302, 42))
	_fight_button = GameUi.button(self, "FIGHT!", Vector2(777, 620), Vector2(451, 58), true)
	_fight_button.pressed.connect(_start_match)

	GameUi.panel(self, Vector2(52, 581), Vector2(686, 1), GameUi.LINE)
	_first_controls = GameUi.label(self, "", Vector2(52, 594), Vector2(686, 28), 17)
	_second_controls = GameUi.label(self, "", Vector2(52, 625), Vector2(686, 26), 16, GameUi.SOFT)
	_controls_note = GameUi.label(self, "", Vector2(52, 653), Vector2(686, 26), 16, GameUi.SOFT)


func _build_preview(index: int) -> void:
	var at := Vector2(777 + index * 228, 153)
	var side_color := GameUi.LEFT if index == 0 else GameUi.RIGHT
	var card := GameUi.panel(self, at, Vector2(223, 268), GameUi.INK, GameUi.LINE, 1, 8)
	GameUi.panel(card, Vector2(12, 13), Vector2(199, 4), side_color)
	_portraits.append(GameUi.picture(card, Vector2(26, 27), Vector2(171, 126)))
	var model_preview := FighterPreview3D.new()
	GameUi.place(card, model_preview, Vector2(26, 27), Vector2(171, 126))
	_model_previews.append(model_preview)
	_fighter_names.append(GameUi.label(card, "", Vector2(8, 153), Vector2(207, 40),
		36, side_color, true, HORIZONTAL_ALIGNMENT_CENTER))
	_fighter_styles.append(GameUi.label(card, "", Vector2(8, 191), Vector2(207, 25),
		16, GameUi.SOFT, false, HORIZONTAL_ALIGNMENT_CENTER))
	_supers.append(GameUi.label(card, "", Vector2(8, 225), Vector2(207, 31),
		23, GameUi.GOLD, true, HORIZONTAL_ALIGNMENT_CENTER))


func _refresh() -> void:
	_slot_buttons[0].text = "1P · PLAY AS"
	_slot_buttons[1].text = "2P · PLAY AS" if _local_two_player else "CPU · FIGHT AGAINST"
	for index in 2:
		var fighter := _roster[_picks[index]]
		var super_move: MoveDefinition = fighter.moves.get(&"super")
		if super_move == null:
			super_move = _default_super
		_slot_buttons[index].set_pressed_no_signal(_active_slot == index)
		_mode_buttons[index].set_pressed_no_signal(_local_two_player == (index == 1))
		_portraits[index].texture = fighter.portrait
		var model_visible := _model_previews[index].show_fighter(fighter, 1 - index * 2)
		_model_previews[index].play_library_clip(&"")
		_model_previews[index].visible = model_visible
		_portraits[index].visible = not model_visible
		_fighter_names[index].text = fighter.display_name.to_upper()
		_fighter_styles[index].text = fighter.style
		_fighter_styles[index].tooltip_text = fighter.team
		_supers[index].text = super_move.display_name.to_upper()
		var cooldown := super_move.cooldown_frames
		if fighter.has_sky_throw():
			cooldown = CombatMatch.SKY_THROW_COOLDOWN_FRAMES
		_supers[index].tooltip_text = "SHAKTI · " + super_move.display_name
		if cooldown > 0:
			var seconds := float(cooldown) / CombatMatch.TICKS_PER_SECOND
			_supers[index].tooltip_text = "%s · %.1f s cooldown" % [super_move.display_name, seconds]
	for index in _roster_buttons.size():
		_roster_buttons[index].set_pressed_no_signal(index == _picks[_active_slot])
	_difficulty_menu.visible = not _local_two_player
	_difficulty_label.visible = not _local_two_player
	var controls := GameUi.player_one_controls(_roster[_picks[0]])
	_first_controls.text = controls[0]
	_second_controls.text = controls[1]
	_controls_note.text = GameUi.P2_CONTROLS if _local_two_player else "Hold away to block. Press Esc for the full controls."
	_animation_menu.clear()
	_animation_menu.add_item("Preview animation")
	_animation_menu.set_item_metadata(0, &"")
	for clip in _model_previews[_active_slot].available_library_clips():
		var label := clip.replace("_RM", " (root motion)").replace("_Fwd", " Forward").capitalize()
		_animation_menu.add_item(label)
		_animation_menu.set_item_metadata(_animation_menu.item_count - 1, StringName(clip))
	_animation_menu.disabled = _animation_menu.item_count == 1
	_animation_menu.select(0)


func _preview_animation(index: int) -> void:
	var clip: StringName = _animation_menu.get_item_metadata(index)
	_model_previews[_active_slot].play_library_clip(clip)


func _set_mode(local_two_player: bool) -> void:
	_local_two_player = local_two_player
	_refresh()


func _select_slot(index: int) -> void:
	_active_slot = index
	_refresh()


func _pick_fighter(index: int) -> void:
	_picks[_active_slot] = index
	_refresh()


func _set_arena(index: int) -> void:
	var selected := _arenas[index]
	_arena_note.text = selected.description
	_arena_note.tooltip_text = selected.description
	arena_selected.emit(selected)


func _start_match() -> void:
	match_requested.emit(_roster[_picks[0]], _roster[_picks[1]], _arenas[_arena_menu.selected],
		_local_two_player, _difficulty_menu.selected)
