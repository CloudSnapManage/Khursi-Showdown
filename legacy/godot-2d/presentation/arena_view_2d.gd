class_name ArenaView2D
extends Node2D

const VIEW_SIZE := Vector2(1280.0, 720.0)

var _definition: ArenaDefinition


func configure(definition: ArenaDefinition) -> void:
	_definition = definition
	queue_redraw()


func _draw() -> void:
	if _definition != null and _definition.background != null:
		draw_texture_rect(_definition.background, Rect2(Vector2.ZERO, VIEW_SIZE), false)
		return

	var floor_y := _definition.floor_y if _definition != null else 612.0
	draw_rect(Rect2(Vector2.ZERO, VIEW_SIZE), Color("#292332"))
	draw_rect(Rect2(0.0, floor_y, VIEW_SIZE.x, VIEW_SIZE.y - floor_y), Color("#42312c"))
	draw_line(Vector2(0.0, floor_y), Vector2(VIEW_SIZE.x, floor_y), Color("#b58d69"), 2.0)
