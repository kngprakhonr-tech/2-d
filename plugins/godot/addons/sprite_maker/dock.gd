@tool
extends VBoxContainer
# Dock: pick a character PNG, choose an animation, press Generate.
# Calls POST {server}/api/sprite, saves <name>.png and a SpriteFrames <name>.tres next to it.

const PRESETS := ["idle", "walk", "run", "jump", "attack", "hurt", "death", "custom"]
const DIRS := {"side": ["right", "left", "front", "back"], "iso": ["se", "sw", "s", "e", "w", "ne", "nw", "n"]}

var editor: EditorInterface
var server := LineEdit.new()
var image_path := LineEdit.new()
var out_dir := LineEdit.new()
var preset := OptionButton.new()
var action := LineEdit.new()
var view := OptionButton.new()
var direction := OptionButton.new()
var frames := SpinBox.new()
var cell := SpinBox.new()
var loop_frame := CheckBox.new()
var button := Button.new()
var status := Label.new()
var http := HTTPRequest.new()
var pending_name := ""

func _ready() -> void:
	server.text = "http://localhost:8787"
	image_path.placeholder_text = "res://characters/hero.png"
	out_dir.text = "res://sprites"
	for p in PRESETS: preset.add_item(p)
	preset.select(1)
	action.placeholder_text = "custom action in English"
	view.add_item("side"); view.add_item("iso")
	view.item_selected.connect(func(_i): _fill_dirs())
	_fill_dirs()
	frames.min_value = 2; frames.max_value = 32; frames.value = 8
	cell.min_value = 16; cell.max_value = 512; cell.step = 16; cell.value = 128
	loop_frame.text = "Loop: end on the first pose"
	loop_frame.button_pressed = true
	button.text = "Generate sprite sheet"
	button.pressed.connect(_generate)
	status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	http.timeout = 600
	http.request_completed.connect(_done)
	add_child(http)
	for pair in [["Server", server], ["Character image", image_path], ["Save to", out_dir], ["Animation", preset], ["Custom action", action],
			["View", view], ["Direction", direction], ["Frames", frames], ["Cell size (px)", cell]]:
		var l := Label.new(); l.text = pair[0]
		add_child(l); add_child(pair[1])
	add_child(loop_frame); add_child(button); add_child(status)

func _fill_dirs() -> void:
	direction.clear()
	for d in DIRS[view.get_item_text(view.selected)]: direction.add_item(d)

func _generate() -> void:
	var path := image_path.text.strip_edges()
	if not FileAccess.file_exists(path):
		status.text = "Image not found: " + path
		return
	var p := preset.get_item_text(preset.selected)
	var d := direction.get_item_text(direction.selected)
	pending_name = (action.text.strip_edges().to_snake_case().left(30) if p == "custom" else p) + "_" + d
	var body := {
		"image": Marshalls.raw_to_base64(FileAccess.get_file_as_bytes(path)),
		"preset": p, "action": action.text, "view": view.get_item_text(view.selected), "direction": d,
		"frames": int(frames.value), "cell": int(cell.value), "name": pending_name, "loop_frame": loop_frame.button_pressed,
	}
	button.disabled = true
	status.text = "Generating… (1-5 minutes)"
	var err := http.request(server.text.trim_suffix("/") + "/api/sprite", ["Content-Type: application/json"], HTTPClient.METHOD_POST, JSON.stringify(body))
	if err != OK:
		button.disabled = false
		status.text = "Request failed: %s" % err

func _done(result: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	button.disabled = false
	var data = JSON.parse_string(body.get_string_from_utf8())
	if result != HTTPRequest.RESULT_SUCCESS or code != 200 or typeof(data) != TYPE_DICTIONARY or not data.has("png"):
		status.text = "Error %d: %s" % [code, data.get("error", "") if typeof(data) == TYPE_DICTIONARY else body.get_string_from_utf8().left(200)]
		return
	var dir := out_dir.text.trim_suffix("/")
	DirAccess.make_dir_recursive_absolute(dir)
	var png_path := "%s/%s.png" % [dir, pending_name]
	var f := FileAccess.open(png_path, FileAccess.WRITE)
	f.store_buffer(Marshalls.base64_to_raw(data.png))
	f.close()
	# Build SpriteFrames from the grid (cols x rows, frame count from the JSON atlas)
	var img := Image.load_from_file(png_path)
	var tex := ImageTexture.create_from_image(img)
	var count: int = data.json.frames.size()
	var tag: Dictionary = data.json.meta.frameTags[0]
	var cs := int(cell.value)
	var sf := SpriteFrames.new()
	sf.remove_animation("default")
	sf.add_animation(pending_name)
	sf.set_animation_speed(pending_name, tag.get("fps", 10))
	sf.set_animation_loop(pending_name, tag.get("loop", true))
	editor.get_resource_filesystem().scan()
	await editor.get_resource_filesystem().filesystem_changed
	var imported: Texture2D = load(png_path)
	for i in count:
		var at := AtlasTexture.new()
		at.atlas = imported if imported else tex
		at.region = Rect2((i % int(data.cols)) * cs, (i / int(data.cols)) * cs, cs, cs)
		sf.add_frame(pending_name, at)
	var tres := "%s/%s.tres" % [dir, pending_name]
	ResourceSaver.save(sf, tres)
	editor.get_resource_filesystem().scan()
	status.text = "Saved %s and %s (%d frames). Drag the .tres onto an AnimatedSprite2D." % [png_path, tres, count]
