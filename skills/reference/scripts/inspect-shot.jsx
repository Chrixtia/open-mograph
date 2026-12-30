// Open Mograph. Run via File > Scripts > Run Script File in After Effects.
// Read-only report on the active composition. No file, project or network writes.
(function () {
    var project = app.project;
    var comp = project && project.activeItem;
    if (!comp || !(comp instanceof CompItem)) {
        alert("Open the composition to inspect and move to the frame of interest.");
        return;
    }

    var lines = [], time = comp.time;
    function note(line) { lines.push(line); }
    function get(obj, key) {
        try { return obj ? obj[key] : undefined; } catch (err) { return undefined; }
    }
    function group(obj, key) {
        try { return obj.property(key); } catch (err) { return null; }
    }
    function flag(v) {
        return v === true ? "on" : v === false ? "off" : "unknown";
    }
    function number(n) {
        return typeof n === "number" ? String(Math.round(n * 10000) / 10000) : "unknown";
    }
    function nameOf(v, types, names) {
        for (var i = 0; i < names.length; i++) {
            if (v !== undefined && v === get(types, names[i])) return names[i];
        }
        return "unknown";
    }
    function layerName(layer) {
        return layer ? "#" + layer.index + " " + layer.name : "unknown";
    }
    function values(data) {
        if (typeof data === "number") return number(data);
        if (data && typeof data === "object" && data.length <= 4) {
            var out = [];
            for (var i = 0; i < data.length; i++) out.push(number(data[i]));
            return "[" + out.join(", ") + "]";
        }
        return null;
    }

    // Report the host's own property names and raw values. Availability and
    // enum meanings can vary by renderer. Never infer "off" from absent data.
    function settings(layer, match, keep) {
        var props = group(layer, match), items = [];
        if (!props) return;
        for (var k = 1; k <= props.numProperties; k++) {
            var p = group(props, k);
            if (!p || (keep && !keep.test(p.matchName))) continue;
            try {
                var v = values(p.valueAtTime(time, false));
                if (v !== null) items.push(p.name + " " + v);
            } catch (err) { /* Unavailable in this host or layer mode. */ }
        }
        if (items.length) note("    " + props.name + " | " + items.join(" / "));
    }

    function footage(layer) {
        var src = get(layer, "source");
        if (!src) return;
        var main = get(src, "mainSource");
        var desc = [src.name];
        if (get(src, "footageMissing")) desc.push("missing footage");
        if (src instanceof CompItem) desc.push("nested composition");
        if (get(main, "isStill")) desc.push("still");
        else if (src.frameRate) desc.push(number(src.frameRate) + " fps");
        if (get(main, "hasAlpha")) {
            var alpha = nameOf(main.alphaMode, AlphaMode, ["STRAIGHT", "PREMULTIPLIED", "IGNORE"]);
            desc.push("alpha " + alpha);
            if (alpha === "PREMULTIPLIED") desc.push("matte RGB " + values(main.premulColor));
            if (get(main, "invertAlpha")) desc.push("inverted");
        }
        if (get(src, "useProxy")) desc.push("proxy active (listed settings describe the original)");
        note("    Source | " + desc.join(" / "));
    }

    function effects(layer) {
        var fx = group(layer, "ADBE Effect Parade"), list = [];
        if (!fx || !fx.numProperties) return;
        for (var k = 1; k <= fx.numProperties; k++) {
            var p = group(fx, k);
            if (p) list.push(p.name + " [" + p.matchName + ", " + flag(get(p, "enabled")) + "]");
        }
        note("    Effects " + flag(get(layer, "effectsActive")) + " | " + list.join(" > "));
    }

    function inspect(layer) {
        var desc = [layerName(layer)];
        if (layer instanceof LightLayer) {
            desc.push("light " + nameOf(layer.lightType, LightType,
                      ["PARALLEL", "SPOT", "POINT", "AMBIENT", "ENVIRONMENT"]));
        } else if (layer instanceof CameraLayer) desc.push("camera");
        else if (typeof ThreeDModelLayer !== "undefined" && layer instanceof ThreeDModelLayer) desc.push("3D model");
        else if (layer.threeDLayer) desc.push("3D layer");
        if (get(layer, "isTrackMatte")) desc.push("matte source");
        if (get(layer, "motionBlur")) desc.push("layer blur on");
        desc.push(layer.activeAtTime(time) ? "active" : "inactive");
        note(desc.join(" / "));

        if (layer instanceof LightLayer) {
            var emitter = get(layer, "lightSource");
            if (emitter) note("    Environment source | " + layerName(emitter));
            settings(layer, "ADBE Light Options Group");
        } else if (layer instanceof CameraLayer) {
            settings(layer, "ADBE Camera Options Group", /Camera (Zoom|Focus Distance|Depth of Field|Aperture|Blur Level)$/);
        } else {
            footage(layer);
            if (get(layer, "hasTrackMatte")) {
                var mode = nameOf(layer.trackMatteType, TrackMatteType,
                                  ["ALPHA", "ALPHA_INVERTED", "LUMA", "LUMA_INVERTED"]);
                var matte = get(layer, "trackMatteLayer");
                if (!matte && parseFloat(app.version) < 23 && layer.index > 1) matte = comp.layer(layer.index - 1);
                note("    Track matte | " + mode + " from " + layerName(matte));
            }
            effects(layer);
            if (layer.threeDLayer) settings(layer, "ADBE Material Options Group", /Shadow|Accepts Lights/i);
        }
    }

    note("Open Mograph  /  After Effects " + app.version);
    note(comp.name + "  /  elapsed " + number(time) + " s  /  relative frame " + number(time * comp.frameRate));
    note(comp.width + " x " + comp.height + "  /  pixel aspect " + number(comp.pixelAspect) +
         "  /  " + number(comp.frameRate) + " fps  /  " + number(comp.duration) + " s");
    note("Renderer | " + comp.renderer + "  /  " + project.bitsPerChannel + " bpc");
    var space = get(project, "workingSpace");
    note("Working space | " + (space === "" ? "None" : (space || "unknown")) +
         "  /  linearize " + flag(get(project, "linearizeWorkingSpace")) +
         "  /  linear blending " + flag(get(project, "linearBlending")));
    note("Comp motion blur " + flag(comp.motionBlur) + "  /  shutter " + number(comp.shutterAngle) +
         " degrees  /  phase " + number(comp.shutterPhase) + " degrees");
    note("Active camera | " + (comp.activeCamera ? layerName(comp.activeCamera) : "default view"));
    note("");
    for (var i = 1; i <= comp.numLayers; i++) {
        try { inspect(comp.layer(i)); }
        catch (error) { note("    Layer " + i + " | Some settings are unavailable in this host."); }
    }
    note("");
    note("Top-level layers at this time. Values are raw host settings. Hidden matte sources can still affect a layer.");
    note("Check the actual edge, light and motion over the whole shot. Inspect nested compositions separately.");

    var win = new Window("dialog", "Open Mograph | Shot report", undefined, {resizeable: true});
    win.alignChildren = ["fill", "fill"];
    var text = win.add("edittext", undefined, lines.join("\r\n"),
                       {multiline: true, readonly: true, scrollable: true});
    text.preferredSize = [640, 415];
    var close = win.add("button", undefined, "Close", {name: "ok"});
    close.alignment = ["right", "bottom"];
    win.onResizing = win.onResize = function () { this.layout.resize(); };
    win.show();
}());
