class_name MatchRules
extends Resource

@export_range(100.0, 1280.0, 1.0) var arena_width: float = 1100.0
@export_range(1.0, 1280.0, 1.0) var spawn_spacing: float = 370.0
@export_range(1.0, 4500.0, 1.0) var gravity: float = 2200.0
@export_range(1, 300, 1, "or_greater") var round_seconds: int = 60
@export_range(1, 5, 1, "or_greater") var rounds_to_win: int = 2
@export_range(1, 300, 1) var intro_frames: int = 100
@export_range(1, 300, 1) var round_end_frames: int = 95
@export_range(1.0, 100.0, 1.0, "or_greater") var meter_max: float = 100.0
@export_range(0.0, 1.0, 0.01) var block_chip_fraction: float = 0.12
