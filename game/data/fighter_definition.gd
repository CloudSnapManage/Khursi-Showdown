class_name FighterDefinition
extends Resource

@export var id: StringName
@export var display_name: String
@export var team: String
@export var style: String
@export_multiline var description: String
@export var sort_order: int
@export var primary_color: Color = Color.WHITE
@export var accent_color: Color = Color.GOLD

@export_group("Combat")
@export_range(1.0, 5000.0, 1.0, "or_greater") var max_health: float = 1000.0
@export_range(1.0, 600.0, 1.0, "or_greater") var walk_speed: float = 220.0
@export_range(1.0, 1200.0, 1.0, "or_greater") var jump_speed: float = 790.0
@export_range(1.0, 150.0, 1.0) var body_width: float = 64.0
@export_range(1.0, 300.0, 1.0) var body_height: float = 150.0
@export_range(0.1, 3.0, 0.01) var power_scale: float = 1.0
@export_range(0.1, 3.0, 0.01) var reach_scale: float = 1.0
@export_range(0.1, 3.0, 0.01) var weight: float = 1.0
@export var moves: Dictionary[StringName, MoveDefinition] = {}
## For Player 1, use W for the signature move and Space to jump. I remains a super key.
@export var special_on_w: bool = false

@export_group("Presentation")
@export var portrait: Texture2D
@export var model_scene: PackedScene
@export_range(0.1, 5.0, 0.01) var model_scale: float = 1.0
@export var model_offset: Vector3
@export var super_animation: StringName = &"super"
@export var sounds: Dictionary[StringName, AudioCue] = {}


func has_sky_throw() -> bool:
	return id == &"shah_sahab"
