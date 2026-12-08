class_name AudioCue
extends Resource

@export var clips: Array[AudioStream] = []
@export_range(-40.0, 0.0, 0.5) var volume_db: float = -8.0
@export_range(0.5, 2.0, 0.01) var pitch_min: float = 1.0
@export_range(0.5, 2.0, 0.01) var pitch_max: float = 1.0
