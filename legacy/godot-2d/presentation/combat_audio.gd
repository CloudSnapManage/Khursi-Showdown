class_name CombatAudio
extends Node

const VOICE_COUNT := 12

var _bank: SoundBank
var _enabled := true
var _players: Array[AudioStreamPlayer] = []
var _next_voice := 0


func configure(bank: SoundBank) -> void:
	_bank = bank


func set_sound_enabled(enabled: bool) -> void:
	_enabled = enabled
	if not enabled:
		_stop_all()


func play_cue(event: StringName, fighter: FighterDefinition = null) -> void:
	if not _enabled:
		return
	var cue: AudioCue
	if fighter != null:
		cue = fighter.sounds.get(event)
	if (cue == null or cue.clips.is_empty()) and _bank != null:
		cue = _bank.cues.get(event)
	if cue == null or cue.clips.is_empty():
		return
	var clip := cue.clips.pick_random() as AudioStream
	if clip != null:
		var player := _available_voice()
		player.stream = clip
		player.volume_db = cue.volume_db
		player.pitch_scale = randf_range(minf(cue.pitch_min, cue.pitch_max), maxf(cue.pitch_min, cue.pitch_max))
		player.play()


func _available_voice() -> AudioStreamPlayer:
	for player in _players:
		if not player.playing:
			return player
	if _players.size() < VOICE_COUNT:
		var player := AudioStreamPlayer.new()
		_players.append(player)
		add_child(player)
		return player
	var voice := _players[_next_voice]
	_next_voice = (_next_voice + 1) % VOICE_COUNT
	voice.stop()
	return voice


func _exit_tree() -> void:
	_stop_all()


func _stop_all() -> void:
	for player in _players:
		player.stop()
		player.stream = null
