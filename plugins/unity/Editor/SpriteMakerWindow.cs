// Unity Editor window: Window > Sprite Maker.
// Sends a character texture to your Sprite sheet maker server (POST /api/sprite),
// saves the returned sheet under Assets/Sprites and slices it into a grid of sprites.
using System;
using System.IO;
using System.Linq;
using System.Text;
using UnityEditor;
using UnityEngine;
using UnityEngine.Networking;

public class SpriteMakerWindow : EditorWindow
{
    static readonly string[] Presets = { "idle", "walk", "run", "jump", "attack", "hurt", "death", "custom" };
    static readonly string[] Views = { "side", "iso" };
    static readonly string[][] Dirs = {
        new[] { "right", "left", "front", "back" },
        new[] { "se", "sw", "s", "e", "w", "ne", "nw", "n" },
    };

    string server = "http://localhost:8787";
    Texture2D character;
    string outDir = "Assets/Sprites";
    int preset = 1, view, dir, frames = 8, cell = 128;
    string action = "";
    bool loopFrame = true;
    string status = "";
    UnityWebRequest req;
    string pendingName;

    [Serializable] class Body { public string image, preset, action, view, direction, name; public int frames, cell; public bool loop_frame; }
    [Serializable] class Reply { public string png; public int cols, rows; public string error; }

    [MenuItem("Window/Sprite Maker")]
    static void Open() => GetWindow<SpriteMakerWindow>("Sprite Maker");

    void OnGUI()
    {
        server = EditorGUILayout.TextField("Server", server);
        character = (Texture2D)EditorGUILayout.ObjectField("Character", character, typeof(Texture2D), false);
        outDir = EditorGUILayout.TextField("Save to", outDir);
        preset = EditorGUILayout.Popup("Animation", preset, Presets);
        if (Presets[preset] == "custom") action = EditorGUILayout.TextField("Custom action (English)", action);
        int v = EditorGUILayout.Popup("View", view, Views);
        if (v != view) { view = v; dir = 0; }
        dir = EditorGUILayout.Popup("Direction", dir, Dirs[view]);
        frames = EditorGUILayout.IntSlider("Frames", frames, 2, 32);
        cell = EditorGUILayout.IntPopup("Cell size", cell, new[] { "32", "64", "96", "128", "256" }, new[] { 32, 64, 96, 128, 256 });
        loopFrame = EditorGUILayout.Toggle("Loop (end on first pose)", loopFrame);
        using (new EditorGUI.DisabledScope(req != null || character == null))
            if (GUILayout.Button("Generate sprite sheet", GUILayout.Height(32))) Generate();
        EditorGUILayout.HelpBox(string.IsNullOrEmpty(status) ? "AI takes 1-5 minutes per animation." : status, MessageType.Info);
    }

    void Generate()
    {
        string path = AssetDatabase.GetAssetPath(character);
        byte[] bytes = File.ReadAllBytes(path); // original file, so the texture doesn't need Read/Write enabled
        string p = Presets[preset], d = Dirs[view][dir];
        pendingName = (p == "custom" ? new string(action.ToLower().Where(char.IsLetterOrDigit).Take(24).ToArray()) : p) + "_" + d;
        var body = new Body {
            image = (path.EndsWith(".png", StringComparison.OrdinalIgnoreCase) ? "data:image/png;base64," : "data:image/jpeg;base64,") + Convert.ToBase64String(bytes),
            preset = p, action = action, view = Views[view], direction = d, name = pendingName, frames = frames, cell = cell, loop_frame = loopFrame,
        };
        req = new UnityWebRequest(server.TrimEnd('/') + "/api/sprite", "POST") {
            uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(JsonUtility.ToJson(body))),
            downloadHandler = new DownloadHandlerBuffer(),
            timeout = 600,
        };
        req.SetRequestHeader("Content-Type", "application/json");
        status = "Generating…";
        req.SendWebRequest().completed += _ => Done();
    }

    void Done()
    {
        var r = req; req = null;
        var reply = JsonUtility.FromJson<Reply>(r.downloadHandler.text ?? "{}") ?? new Reply();
        if (r.result != UnityWebRequest.Result.Success || string.IsNullOrEmpty(reply.png))
        {
            status = $"Error {r.responseCode}: {reply.error ?? r.error}";
            r.Dispose(); Repaint(); return;
        }
        r.Dispose();
        Directory.CreateDirectory(outDir);
        string file = $"{outDir}/{pendingName}.png";
        File.WriteAllBytes(file, Convert.FromBase64String(reply.png));
        AssetDatabase.ImportAsset(file);
        // Slice into a grid. (Frames past the last one in the final row are empty and skipped.)
        var imp = (TextureImporter)AssetImporter.GetAtPath(file);
        imp.textureType = TextureImporterType.Sprite;
        imp.spriteImportMode = SpriteImportMode.Multiple;
        imp.filterMode = FilterMode.Point;
        imp.textureCompression = TextureImporterCompression.Uncompressed;
        int n = Math.Min(frames, reply.cols * reply.rows);
#pragma warning disable 0618 // spritesheet is simple and works in every Unity version
        imp.spritesheet = Enumerable.Range(0, n).Select(i => new SpriteMetaData {
            name = $"{pendingName}_{i}",
            rect = new Rect(i % reply.cols * cell, (reply.rows - 1 - i / reply.cols) * cell, cell, cell),
            pivot = new Vector2(0.5f, 0f), alignment = (int)SpriteAlignment.BottomCenter,
        }).ToArray();
#pragma warning restore 0618
        imp.SaveAndReimport();
        status = $"Saved {file} ({n} sprites). Select them all and drag into the Scene to make an animation.";
        Repaint();
    }
}
