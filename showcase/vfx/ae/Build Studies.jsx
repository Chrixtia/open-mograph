// After Effects ExtendScript. Run from the extracted study directory.
// Adds items only. No project settings, files or existing layers are modified.
(function () {
    if (!app.project) {
        alert("Open an After Effects project before building the three studies.");
        return;
    }
    var project = app.project;
    var base = new File($.fileName).parent;
    var fps = 60, frames = 240, duration = frames / fps, size = 1080;
    var assets = {}, folders = {}, files = [], header;
    var moving = new File(base.fsName + "/sequences.txt").exists;

    function path(relative) {
        return new File(base.fsName + "/" + relative);
    }

    function plan(shot, name, type) {
        var sequence = moving && type === "layer";
        var prefix = shot + "/" + name;
        var file = path(prefix + (sequence ? "/0000.png" : type === "movie" ? ".mp4" : ".png"));
        if (!file.exists) throw new Error("Missing " + file.fsName);
        if (sequence) {
            for (var i = 1; i < frames; i++) {
                var frame = path(prefix + "/" + ("000" + i).slice(-4) + ".png");
                if (!frame.exists) throw new Error("Missing " + frame.fsName);
            }
        }
        files.push({shot: shot, name: name, key: prefix, file: file, sequence: sequence});
    }

    function addFolder(name) {
        var dir = project.items.addFolder(name);
        dir.parentFolder = header;
        return dir;
    }

    function read(info) {
        var options = new ImportOptions(info.file);
        options.sequence = info.sequence;
        if (info.sequence) options.forceAlphabetical = false;
        var item = project.importFile(options);
        item.parentFolder = folders[info.shot];
        item.name = info.shot + " / " + info.name;
        if (item.width !== size || item.height !== size) throw new Error("Unexpected size for " + info.key);
        var media = item.mainSource;
        if (media.hasAlpha) {
            media.alphaMode = AlphaMode.STRAIGHT;
            media.invertAlpha = false;
        }
        if (info.sequence) {
            if (media.isStill) throw new Error("Expected an image sequence for " + info.key);
            media.conformFrameRate = fps;
        }
        if (info.sequence || info.name === "reference") {
            if (Math.abs(item.frameRate - fps) > 0.001) throw new Error("Expected 60 fps for " + info.key);
            if (Math.abs(item.duration - duration) > 0.5 / fps) throw new Error("Expected 240 frames for " + info.key);
        }
        assets[info.key] = item;
    }

    function make(name, focus) {
        var comp = project.items.addComp(name, size, size, 1, duration, fps);
        comp.parentFolder = header;
        comp.displayStartTime = 0;
        comp.time = focus / fps;
        return comp;
    }

    function place(comp, key, name, visible) {
        var layer = comp.layers.add(assets[key]);
        layer.startTime = 0;
        layer.inPoint = 0;
        layer.outPoint = duration;
        layer.name = name;
        layer.enabled = visible !== false;
        return layer;
    }

    function compare(comp, shot) {
        place(comp, shot + "/reference", "Rendered reference / toggle to compare", false);
    }

    // Only show a static test over a moving shot at its matching frame.
    function diagnostic(comp, key, name, frame) {
        var layer = place(comp, key, name + " / frame " + frame, false);
        if (moving) {
            layer.inPoint = frame / fps;
            layer.outPoint = (frame + 1) / fps;
        }
    }

    // Resolve every file first. Incomplete copies should leave the project untouched.
    try {
        plan("Lift", "reference", "movie");
        plan("Lift", "screen", "layer");
        plan("Lift", "empty", "still");
        plan("Lift", "matte", "layer");
        plan("Lift", "recovered", "layer");
        plan("Lift", "valley", "layer");
        plan("Lift", "light", "layer");
        plan("Lift", "chroma-444", "still");
        plan("Lift", "chroma-420", "still");
        plan("Iris", "reference", "movie");
        plan("Iris", "clay", "still");
        plan("Iris", "small", "still");
        plan("Iris", "key", "still");
        plan("Iris", "result", "still");
        plan("Iris", "depth", "still");
        plan("Iris", "normals", "still");
        plan("Sounding", "reference", "movie");
        plan("Sounding", "sky", "layer");
        plan("Sounding", "whale", "layer");
        plan("Sounding", "water", "layer");
        plan("Sounding", "spray", "layer");
        plan("Sounding", "once", "still");
        plan("Sounding", "twice", "still");
    } catch (problem) {
        alert("Study files could not be found. Extract the entire archive first.\n" + problem.toString());
        return;
    }

    app.beginUndoGroup("Build three VFX studies");
    try {
        header = project.items.addFolder(moving ? "VFX studies / sequences" : "VFX studies / stills");
        folders.Lift = addFolder("Lift media");
        folders.Iris = addFolder("Iris media");
        folders.Sounding = addFolder("Sounding media");
        for (var id = 0; id < files.length; id++) read(files[id]);

        var lift = make("Lift / Composite", 120);
        place(lift, "Lift/valley", "Valley");
        place(lift, "Lift/recovered", "Balloon / straight alpha with haze");
        place(lift, "Lift/light", "Burner / additive light").blendingMode = BlendingMode.ADD;
        place(lift, "Lift/matte", "Coverage / grayscale", false);
        diagnostic(lift, "Lift/chroma-444", "Key from 4:4:4", 120);
        diagnostic(lift, "Lift/chroma-420", "Key from 4:2:0", 120);
        compare(lift, "Lift");

        var practice = make("Lift / Pull a key", 120);
        place(practice, "Lift/valley", "Valley behind screen");
        place(practice, "Lift/empty", "Empty screen / toggle to inspect", false);
        var plate = place(practice, "Lift/screen", "Apply the Keylight preset here");
        plate.comment = "Sample green next to the balloon. Compare the alpha at the cables. See the study notes.";
        plate.selected = true;

        var iris = make("Iris / Turntable", 56);
        place(iris, "Iris/reference", "Cycles render / see Iris.glb to relight");
        var light = make("Iris / Lighting at frame 56", 56);
        place(light, "Iris/result", "Full lighting");
        place(light, "Iris/key", "Large key and world", false);
        place(light, "Iris/small", "Small key and world", false);
        place(light, "Iris/clay", "Clay / full lighting", false);
        place(light, "Iris/depth", "Depth preview / near white", false);
        place(light, "Iris/normals", "Normal preview / XYZ as RGB", false);

        var print = make("Sounding / Composite", 45);
        place(print, "Sounding/sky", "Sky with rear waves and spray");
        place(print, "Sounding/whale", "Whale / full cutout");
        place(print, "Sounding/water", "Water / use its alpha once");
        place(print, "Sounding/spray", "Near spray");
        diagnostic(print, "Sounding/once", "Whale coverage / one occlusion", 45);
        diagnostic(print, "Sounding/twice", "Whale coverage / double occlusion", 45);
        compare(print, "Sounding");

        var matte = make("Sounding / Inverted alpha", 45);
        var cutout = place(matte, "Sounding/whale", "Whale above the water");
        var wave = place(matte, "Sounding/water", "Moving foreground matte");
        if (cutout.setTrackMatte) {
            cutout.setTrackMatte(wave, TrackMatteType.ALPHA_INVERTED);
        } else {
            cutout.trackMatteType = TrackMatteType.ALPHA_INVERTED;
        }
        wave.enabled = false;
        lift.openInViewer();
    } catch (error) {
        alert("After Effects stopped while building the studies. Undo the group to remove partial items.\n" + error.toString());
    } finally {
        app.endUndoGroup();
    }
}());
