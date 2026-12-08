class_name GameUi
extends RefCounted

const PAPER := Color("#fff3db")
const SOFT := Color("#d7c6be")
const INK := Color("#1a121a")
const PANEL := Color("#251a23")
const LINE := Color("#65454b")
const GOLD := Color("#ffc169")
const LEFT := Color("#f48367")
const RIGHT := Color("#79c6e6")
const DISPLAY_FONT := preload("res://ui/fonts/Teko-Regular.woff2")
const P2_CONTROLS := "P2   Arrows move   ·   1 punch   ·   2 kick   ·   3 grab   ·   4 parry   ·   5 super"


static func player_one_controls(fighter: FighterDefinition) -> PackedStringArray:
	var jump := "Space" if fighter.special_on_w else "W"
	var super_keys := "W or I" if fighter.special_on_w else "I or Space"
	var move := fighter.moves.get(&"super") as MoveDefinition
	var special := move.display_name if move != null else "SHAKTI"
	return PackedStringArray([
		"P1   A / D move   ·   %s jump   ·   S crouch   ·   J punch   ·   K kick" % jump,
		"L grab   ·   U parry   ·   %s for %s" % [super_keys, special],
	])


static func make_theme() -> Theme:
	var theme := Theme.new()
	theme.default_font_size = 17
	for category in [&"Button", &"OptionButton"]:
		theme.set_color(&"font_color", category, PAPER)
		theme.set_color(&"font_hover_color", category, PAPER)
		theme.set_color(&"font_pressed_color", category, GOLD)
		theme.set_color(&"font_focus_color", category, PAPER)
		theme.set_color(&"font_disabled_color", category, SOFT.darkened(0.35))
		theme.set_stylebox(&"normal", category, box(PANEL, LINE, 1, 6))
		theme.set_stylebox(&"hover", category, box(Color("#362430"), SOFT, 1, 6))
		theme.set_stylebox(&"pressed", category, box(Color("#3d271f"), GOLD, 2, 6))
		theme.set_stylebox(&"disabled", category, box(INK, LINE.darkened(0.40), 1, 6))
		theme.set_stylebox(&"focus", category, box(Color.TRANSPARENT, GOLD, 2, 6))
	theme.set_color(&"font_color", &"PopupMenu", PAPER)
	theme.set_color(&"font_hover_color", &"PopupMenu", PAPER)
	theme.set_stylebox(&"panel", &"PopupMenu", box(INK, LINE, 1, 6))
	theme.set_stylebox(&"hover", &"PopupMenu", box(PANEL, LINE, 0, 4))
	theme.set_constant(&"v_separation", &"PopupMenu", 10)
	return theme


static func box(fill: Color, border: Color, width: int = 0, radius: int = 0) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = fill
	style.border_color = border
	style.set_border_width_all(width)
	style.set_corner_radius_all(radius)
	style.content_margin_left = 12.0
	style.content_margin_right = 12.0
	return style


static func place(parent: Node, control: Control, at: Vector2, dimensions: Vector2) -> void:
	parent.add_child(control)
	control.position = at
	control.size = dimensions


static func panel(
	parent: Node, at: Vector2, dimensions: Vector2, fill: Color,
	border: Color = Color.TRANSPARENT, width: int = 0, radius: int = 0
) -> Panel:
	var surface := Panel.new()
	surface.mouse_filter = Control.MOUSE_FILTER_IGNORE
	surface.add_theme_stylebox_override(&"panel", box(fill, border, width, radius))
	place(parent, surface, at, dimensions)
	return surface


static func label(
	parent: Node, caption: String, at: Vector2, dimensions: Vector2, font_size: int = 17,
	color: Color = PAPER, display_font: bool = false, align: HorizontalAlignment = HORIZONTAL_ALIGNMENT_LEFT
) -> Label:
	var control := Label.new()
	control.text = caption
	control.clip_text = true
	control.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	control.horizontal_alignment = align
	control.add_theme_color_override(&"font_color", color)
	control.add_theme_font_size_override(&"font_size", font_size)
	if display_font:
		control.add_theme_font_override(&"font", DISPLAY_FONT)
	place(parent, control, at, dimensions)
	return control


static func button(
	parent: Node, caption: String, at: Vector2, dimensions: Vector2, primary: bool = false
) -> Button:
	var control := Button.new()
	control.text = caption
	if primary:
		control.add_theme_font_override(&"font", DISPLAY_FONT)
		control.add_theme_font_size_override(&"font_size", 34)
		for state in [&"font_color", &"font_hover_color", &"font_pressed_color", &"font_focus_color"]:
			control.add_theme_color_override(state, INK)
		control.add_theme_stylebox_override(&"normal", box(GOLD, GOLD, 1, 6))
		control.add_theme_stylebox_override(&"hover", box(PAPER, PAPER, 1, 6))
		control.add_theme_stylebox_override(&"pressed", box(LEFT, LEFT, 1, 6))
	place(parent, control, at, dimensions)
	return control


static func picture(parent: Node, at: Vector2, dimensions: Vector2) -> TextureRect:
	var control := TextureRect.new()
	control.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	control.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	control.mouse_filter = Control.MOUSE_FILTER_IGNORE
	control.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	place(parent, control, at, dimensions)
	return control
