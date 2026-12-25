// AE-03.1 and AE-03.2. Run from File > Scripts > Run Script File in a clean, empty project.
(function () {
    var fps = 30;
    var frameSamples = [0, 9.5, 10, 15, 15.5, 32, 39.5, 40, 54.5, 55, 59.5, 60, 69.5, 70];
    var cases = [
        {id: "offset", source: "Timeline Source 30", endFrame: 70, reverse: false},
        {id: "reverse", source: "Timeline Source 30", endFrame: 55, reverse: true},
        {id: "fractional", source: "Timeline Source 23.976", endFrame: 70, reverse: false}
    ];

    function quoted(value) {
        return '"' + String(value).replace(/[^ -~]|["\\]/g, function (character) {
            return "\\u" + ("0000" + character.charCodeAt(0).toString(16)).slice(-4);
        }) + '"';
    }

    function numeric(value) {
        if (typeof value !== "number" || !isFinite(value)) throw Error("Non-finite AE sample");
        return String(value);
    }

    function position(layer) {
        return layer.property("ADBE Transform Group").property("ADBE Position");
    }

    function linearKeys(property) {
        for (var key = 1; key <= property.numKeys; key++) {
            property.setInterpolationTypeAtKey(key, KeyframeInterpolationType.LINEAR);
        }
    }

    function makeSource(project, name, rate) {
        var comp = project.items.addComp(name, 640, 360, 1, 3, rate);
        var rig = comp.layers.addNull();
        rig.name = "Source Rig";
        rig.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([0, 0]);
        var rigPosition = position(rig);
        rigPosition.setValueAtTime(0, [100, 50]);
        rigPosition.setValueAtTime(2.5, [175, 50]);
        linearKeys(rigPosition);
        var child = comp.layers.addSolid([1, 0.5, 0], "Child", 32, 32, 1, 3);
        child.parent = rig;
        position(child).setValue([7, 11]);
        return comp;
    }

    function expressionControls(comp) {
        var layer = comp.layers.addNull();
        layer.name = "Expression Controls";
        var effects = layer.property("ADBE Effect Parade");
        // Adding to an indexed group can invalidate existing property references.
        effects.addProperty("ADBE Slider Control").name = "Base";
        effects.addProperty("ADBE Slider Control").name = "Gain";
        effects.addProperty("ADBE Slider Control").name = "Result";
        effects.property("Base").property(1).setValue(5);
        var gain = effects.property("Gain").property(1);
        gain.setValueAtTime(0, 2);
        gain.setValueAtTime(2, 8);
        linearKeys(gain);
        var result = effects.property("Result").property(1);
        result.setValue(17);
        result.expression = "effect('Base')(1) + 2 * effect('Gain')(1)";
    }

    function makeParent(project, testCase, source) {
        var comp = project.items.addComp(testCase.id, 640, 360, 1, 3, fps);
        var early = comp.layers.add(source);
        early.name = "Early";
        early.outPoint = 60 / fps;
        position(early).setValue([150, 180]);

        var later = comp.layers.add(source);
        later.name = "Later";
        later.startTime = 10 / fps;
        if (testCase.reverse) {
            later.timeRemapEnabled = true;
            var remap = later.property("ADBE Time Remapping");
            remap.setValueAtTime(10 / fps, 1.5);
            remap.setValueAtTime(55 / fps, 0);
            for (var key = remap.numKeys; key >= 1; key--) {
                var keyFrame = remap.keyTime(key) * fps;
                if (Math.abs(keyFrame - 10) > 0.00001 && Math.abs(keyFrame - 55) > 0.00001) {
                    remap.removeKey(key);
                }
            }
            linearKeys(remap);
        }
        later.inPoint = 10 / fps;
        later.outPoint = testCase.endFrame / fps;
        var motion = position(later);
        motion.setValueAtTime(10 / fps, [350, 180]);
        motion.setValueAtTime(32 / fps, [430, 180]);
        linearKeys(motion);

        var probe = comp.layers.addNull();
        probe.name = "Probe";
        probe.moveToEnd();
        probe.property("ADBE Effect Parade").addProperty("ADBE Slider Control");
        expressionControls(comp);
        return comp;
    }

    function findComp(project, name) {
        for (var i = 1; i <= project.numItems; i++) {
            var item = project.item(i);
            if (item instanceof CompItem && item.name === name) return item;
        }
        throw Error("Missing fixture composition " + name);
    }

    function evaluate(slider, expression, seconds) {
        slider.expression = expression;
        var value = slider.valueAtTime(seconds, false);
        if (slider.expressionError) throw Error(slider.expressionError);
        return numeric(value);
    }

    function observe(project) {
        var observations = [];
        for (var i = 0; i < cases.length; i++) {
            var testCase = cases[i];
            var comp = findComp(project, testCase.id);
            var motion = position(comp.layer("Later"));
            var source = findComp(project, testCase.source);
            if (comp.layer("Early").source.id !== source.id || comp.layer("Later").source.id !== source.id ||
                    source.layer("Child").parent.name !== "Source Rig") {
                throw Error("Fixture instance or parenting changed in " + testCase.id);
            }
            var slider = comp.layer("Probe").property("ADBE Effect Parade").property(1).property(1);
            var controls = comp.layer("Expression Controls").property("ADBE Effect Parade");
            var base = controls.property("Base").property(1);
            var gain = controls.property("Gain").property(1);
            var result = controls.property("Result").property(1);
            if (!result.expressionEnabled) throw Error("Expression Controls / Result is disabled in " + testCase.id);
            var instances = ["Early", "Later"];
            for (var j = 0; j < frameSamples.length; j++) {
                var frame = frameSamples[j];
                var seconds = frame / fps;
                var evaluated = result.valueAtTime(seconds, false);
                if (result.expressionError) {
                    throw Error(testCase.id + " / Expression Controls / Result: " + result.expressionError);
                }
                for (var k = 0; k < instances.length; k++) {
                    var layer = comp.layer(instances[k]);
                    var active = layer.activeAtTime(seconds);
                    var sourceTime = "thisComp.layer(" + quoted(layer.name) + ").sourceTime(time)";
                    var observedTime = "null";
                    var observedWorldX = "null";
                    var observedWorldY = "null";
                    if (active) {
                        observedTime = evaluate(slider, sourceTime, seconds);
                        var world = "var child = comp(" + quoted(source.name) + ").layer('Child');" +
                            "child.toWorld(child.anchorPoint, " + sourceTime + ")";
                        observedWorldX = evaluate(slider, world + "[0]", seconds);
                        observedWorldY = evaluate(slider, world + "[1]", seconds);
                    }
                    observations.push("{\"case\":" + quoted(testCase.id) +
                        ",\"instance\":" + quoted(layer.name) +
                        ",\"parentFrame\":" + numeric(frame) +
                        ",\"visible\":" + String(active) +
                        ",\"inFrame\":" + numeric(layer.inPoint * fps) +
                        ",\"outFrame\":" + numeric(layer.outPoint * fps) +
                        ",\"sourceSeconds\":" + observedTime +
                        ",\"sourceFps\":" + numeric(source.frameRate) +
                        ",\"compFps\":" + numeric(comp.frameRate) +
                        ",\"childWorldX\":" + observedWorldX +
                        ",\"childWorldY\":" + observedWorldY +
                        ",\"instanceX\":" + numeric(position(layer).valueAtTime(seconds, true)[0]) +
                        ",\"laterSecondKeyFrame\":" + numeric(motion.keyTime(2) * fps) +
                        ",\"expression\":" + quoted(result.expression) +
                        ",\"expressionBase\":" + numeric(base.valueAtTime(seconds, true)) +
                        ",\"expressionGain\":" + numeric(gain.valueAtTime(seconds, true)) +
                        ",\"expressionRaw\":" + numeric(result.valueAtTime(seconds, true)) +
                        ",\"expressionValue\":" + numeric(evaluated) + "}");
                }
            }
            // Sampling sets temporary expressions. Leave the saved probe inert.
            slider.expression = "";
        }
        return "[" + observations.join(",\n") + "]";
    }

    function newFile(folder, name) {
        var file = new File(folder.fsName + "/" + name);
        if (file.exists || new Folder(file.fsName).exists) throw Error("Already exists: " + name);
        return file;
    }

    try {
        if (!app.project || app.project.file || app.project.dirty || app.project.numItems !== 0) {
            throw Error("Start with a new, empty, unsaved project.");
        }
        var folder = Folder.selectDialog("Select an empty AE timeline evidence folder");
        if (!folder) return;
        var beforeFile = newFile(folder, "Timeline-Before.aep");
        var editedFile = newFile(folder, "Timeline-Edited.aep");
        var reportFile = newFile(folder, "Timeline-Host.json");
        var source30 = makeSource(app.project, cases[0].source, 30);
        var sourceFractional = makeSource(app.project, cases[2].source, 24000 / 1001);
        for (var i = 0; i < cases.length; i++) {
            makeParent(app.project, cases[i], i === 2 ? sourceFractional : source30);
        }

        var before = observe(app.project);
        app.project.save(beforeFile);
        if (!beforeFile.exists) throw Error("Saving the baseline project failed.");
        var later = position(findComp(app.project, "offset").layer("Later"));
        var retainedValue = later.keyValue(2);
        later.removeKey(2);
        later.setValueAtTime(40 / fps, retainedValue);
        linearKeys(later);
        var edited = observe(app.project);
        app.project.save(editedFile);
        if (!editedFile.exists) throw Error("Saving the edited project failed.");

        app.open(editedFile);
        if (!app.project.file || app.project.file.fsName !== editedFile.fsName) {
            throw Error("Reopening the edited project failed.");
        }
        var reopened = observe(app.project);
        var report = "{\"schemaVersion\":2,\"version\":" + quoted(app.version) +
            ",\"build\":" + quoted(app.buildNumber) + ",\"os\":" + quoted($.os) +
            ",\"expressionEngine\":" + quoted(app.project.expressionEngine) +
            ",\"renderer\":" + quoted(findComp(app.project, "offset").renderer) +
            ",\"before\":" + before + ",\"edited\":" + edited + ",\"reopened\":" + reopened + "}\n";
        reportFile.encoding = "UTF-8";
        if (!reportFile.open("w")) throw Error("Could not create the evidence report.");
        try {
            if (!reportFile.write(report)) throw Error("Could not write the evidence report.");
        } finally {
            reportFile.close();
        }
        alert("Saved the before and edited projects and Timeline-Host.json.");
    } catch (error) {
        alert("Timeline fixture stopped: " + error.toString());
    }
}());
