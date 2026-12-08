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

@export_group("Presentation")
@export var portrait: Texture2D
@export var sprite_frames: SpriteFrames
@export_range(0.1, 5.0, 0.01) var sprite_scale: float = 1.0
@export var sprite_offset: Vector2
@export var sounds: Dictionary[StringName, AudioCue] = {}
