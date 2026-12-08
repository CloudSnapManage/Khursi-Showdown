class_name MoveDefinition
extends Resource

@export var id: StringName
@export var display_name: String
@export var animation: StringName = &"punch"
@export var sound: StringName = &"punch"

@export_group("Timing")
@export_range(0, 180, 1) var startup_frames: int = 4
@export_range(1, 180, 1) var active_frames: int = 4
@export_range(0, 180, 1) var recovery_frames: int = 9
@export_range(0, 180, 1) var hitstun_frames: int = 14
@export_range(0, 180, 1) var blockstun_frames: int = 8
@export_range(0, 900, 1, "or_greater") var cooldown_frames: int = 0

@export_group("Hit")
@export_range(0.0, 1000.0, 1.0, "or_greater") var damage: float = 40.0
@export_range(0.0, 1000.0, 1.0) var reach: float = 65.0
@export var hit_bottom: float = 75.0
@export var hit_top: float = 120.0
@export var knockback: float = 100.0
@export var launch_speed: float = 0.0
@export var lunge_speed: float = 0.0
@export var unblockable: bool = false
@export_range(0.0, 2.0, 0.01) var chip_scale: float = 1.0

@export_group("SHAKTI")
@export_range(0.0, 100.0, 1.0, "or_greater") var meter_gain: float = 8.0
@export_range(0.0, 100.0, 1.0, "or_greater") var meter_cost: float = 0.0
