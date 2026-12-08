class_name ArenaDefinition
extends Resource

@export var id: StringName
@export var display_name: String
@export_multiline var description: String
@export var sort_order: int
@export var background: Texture2D
@export_range(0.0, 720.0, 1.0) var floor_y: float = 600.0
