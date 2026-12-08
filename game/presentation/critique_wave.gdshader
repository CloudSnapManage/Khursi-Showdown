shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;

uniform vec2 span = vec2(4.4, 2.8);
uniform float front = 2.0;
uniform float strength : hint_range(0.0, 1.0) = 1.0;
uniform vec4 ink : source_color = vec4(0.18, 0.09, 0.16, 1.0);
uniform vec4 amber : source_color = vec4(1.0, 0.68, 0.18, 1.0);
uniform vec4 aqua : source_color = vec4(0.25, 0.90, 0.97, 1.0);
uniform vec4 pearl : source_color = vec4(1.0, 0.98, 0.85, 1.0);


void fragment() {
	vec2 p = vec2(UV.x, 0.5 - UV.y) * span;
	float aa = max(fwidth(p.x), fwidth(p.y)) * 0.8;
	float alpha = 0.0;
	vec3 color = ink.rgb;

	// Three tapered compression fronts expand from the mouth.
	for (int i = 0; i < 3; i++) {
		float arc = front - float(i) * 0.41;
		float height = 0.09 + max(0.0, arc) * 0.30;
		float tip = abs(p.y) / height;
		float bend = (0.025 + max(0.0, arc) * 0.105) * tip * tip;
		float line = abs(p.x - arc + bend);
		float taper = 1.0 - smoothstep(0.25, 1.0, tip);
		float width = (0.026 - float(i) * 0.004) * (0.12 + 0.88 * taper);
		float ends = (1.0 - smoothstep(0.91, 1.0, tip)) * smoothstep(0.0, 0.09, arc);
		float outline = (1.0 - smoothstep(width + 0.008, width + 0.008 + aa, line)) * ends;
		float band = 1.0 - smoothstep(width, width + aa, line);
		float core = 1.0 - smoothstep(width * 0.31, width * 0.31 + aa, line);
		vec3 tint = mix(ink.rgb, i == 1 ? aqua.rgb : amber.rgb, band);
		tint = mix(tint, pearl.rgb, core * 0.96);
		color = mix(color, tint, outline);
		alpha = max(alpha, outline);
	}

	// Tapered streaks separate the directions above and below the centre line.
	for (int i = 0; i < 4; i++) {
		float lane = float(i);
		float offset = 0.46 + lane * 0.14;
		float along = (front - offset - p.x) / (0.48 + lane * 0.07);
		float taper = sin(clamp(along, 0.0, 1.0) * PI);
		float slope = i < 2 ? (0.11 + lane * 0.12) : (-0.08 - (lane - 2.0) * 0.12);
		float line = abs(p.y - slope * (p.x + 0.13));
		float width = 0.014 * taper;
		float mask = smoothstep(0.0, 0.18, taper) * smoothstep(0.0, 0.16, p.x);
		float trim = (1.0 - smoothstep(width + 0.006, width + 0.006 + aa, line)) * mask;
		float band = 1.0 - smoothstep(width, width + aa, line);
		color = mix(color, mix(ink.rgb, pearl.rgb, band), trim);
		alpha = max(alpha, trim);
	}

	ALBEDO = color;
	ALPHA = alpha * strength;
}
