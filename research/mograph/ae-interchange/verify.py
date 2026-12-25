"""Record and compare an After Effects interchange run outside the Adobe host."""

import argparse
import hashlib
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET


PROTOCOLS = {"aep": None, "aepx": "Interchange.aepx", "aet": "Template.aet", "older": None}
XML_PROJECT = "{http://www.adobe.com/products/aftereffects}AfterEffectsProject"
XML_BYTE_LIMIT = 16 * 1024 * 1024
PROPERTIES = {"text", "position", "scale", "rotation", "opacity"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def reject_constant(value):
    raise ValueError(f"Unexpected JSON constant {value}")


def read_object(path):
    value = json.loads(path.read_text(encoding="utf-8-sig"), parse_constant=reject_constant)
    require(isinstance(value, dict), f"Expected a JSON object in {path.name}")
    return value


def write_record(path, value):
    with path.open("x", encoding="utf-8") as stream:
        json.dump(value, stream, indent=2)
        stream.write("\n")


def check_binary(path, suffix):
    require(path.suffix == suffix, f"Expected a {suffix} fixture")
    with path.open("rb") as stream:
        header = stream.read(12)
    require(
        header[:4] == b"RIFX" and header[8:12] == b"Egg!"
        and 12 < int.from_bytes(header[4:8], "big") + 8 <= path.stat().st_size,
        f"Expected a complete RIFX/Egg! project container in {path.name}",
    )


class ProjectXmlTreeBuilder(ET.TreeBuilder):
    def doctype(self, name, public_id, system_id):
        raise ValueError("XML fixtures must not contain a DTD or entity declarations")


def check_xml(path):
    require(path.suffix == ".aepx", "Expected an .aepx fixture")
    with path.open("rb") as stream:
        raw = stream.read(XML_BYTE_LIMIT + 1)
    require(len(raw) <= XML_BYTE_LIMIT, "XML exceeds the fixture size limit")
    parser = ET.XMLParser(target=ProjectXmlTreeBuilder())
    require(ET.fromstring(raw, parser).tag == XML_PROJECT, "Expected an After Effects XML project root")


def snapshot(path, expected_project):
    data = read_object(path)
    require(data.get("format") == "open-mograph-ae/1" and data.get("edits") == [],
            f"Expected a read-only bridge snapshot in {path.name}")
    project_path = data.get("projectPath")
    require(isinstance(project_path, str) and re.split(r"[/\\]", project_path)[-1] == expected_project,
            f"{path.name} was not captured with {expected_project} open")

    comps = data.get("comps")
    require(isinstance(comps, list) and comps, f"No compositions in {path.name}")
    comp_indices = {}
    for index, comp in enumerate(comps):
        comp_id = comp.get("id") if isinstance(comp, dict) else None
        require(type(comp_id) is int and comp_id > 0 and comp_id not in comp_indices,
                f"Invalid or duplicate composition ID in {path.name}")
        comp_indices[comp_id] = index

    observed = 0
    for comp in comps:
        require(isinstance(comp, dict) and {"id", "name", "width", "height", "fps", "duration", "layers"} <= comp.keys(),
                f"Invalid composition in {path.name}")
        del comp["id"]
        layers = comp["layers"]
        require(isinstance(layers, list), f"Invalid layer list in {path.name}")
        for index, layer in enumerate(layers, 1):
            require(isinstance(layer, dict) and {"id", "name", "index", "inPoint", "outPoint", "locked", "properties"} <= layer.keys()
                    and layer["index"] == index, f"Invalid layer at index {index} in {path.name}")
            del layer["id"]
            if "sourceCompId" in layer:
                source = layer.pop("sourceCompId")
                require(source is None or (type(source) is int and source in comp_indices),
                        f"Unknown source composition for layer {index} in {path.name}")
                layer["sourceCompIndex"] = None if source is None else comp_indices[source]
            properties = layer["properties"]
            require(isinstance(properties, dict) and properties.keys() <= PROPERTIES,
                    f"Unexpected properties in {path.name}")
            for value in properties.values():
                require(isinstance(value, dict) and (set(value) == {"value"} or
                        (set(value) == {"keys"} and isinstance(value["keys"], list) and
                         value["keys"] and all(isinstance(key, dict) and set(key) == {"time", "value"} for key in value["keys"]))),
                        f"Unverifiable property in {path.name}")
            observed += len(properties)
    require(observed > 0, f"No inspectable layer properties in {path.name}")
    return comps


def build_major(build):
    match = re.fullmatch(r"(\d+)\.\d+(?:\.\d+)?x\d+", build)
    require(match is not None, "Use an exact Adobe build such as 24.0x55")
    return int(match[1])


def record_source(run, scenario, source_build, platform):
    build_major(source_build)
    source = run / "Source.aep"
    before = run / "Before.json"
    check_binary(source, ".aep")
    snapshot(before, source.name)
    write_record(run / "Source.record.json", {
        "schemaVersion": 1,
        "scenario": scenario,
        "sourceBuild": source_build,
        "platform": platform,
        "sourceSha256": digest(source),
        "snapshotSha256": digest(before),
    })


def source_record(run):
    details = read_object(run / "Source.record.json")
    require(details.get("schemaVersion") == 1 and details.get("scenario") in PROTOCOLS,
            "Unsupported source record")
    require(details.get("platform") in ("windows", "macos"), "Missing Adobe host platform")
    build_major(details["sourceBuild"])
    for name, key in (("Source.aep", "sourceSha256"), ("Before.json", "snapshotSha256")):
        require(digest(run / name) == details.get(key), f"{name} changed after source recording")
    check_binary(run / "Source.aep", ".aep")
    return details


def check_intermediate(run, details):
    name = PROTOCOLS[details["scenario"]]
    require(name is not None, "This scenario has no intermediate file")
    artifact = run / name
    source = run / "Source.aep"
    require(not artifact.samefile(source), "Intermediate must be independent of Source.aep")
    if details["scenario"] == "aepx":
        check_xml(artifact)
    else:
        check_binary(artifact, ".aet")
        require(digest(artifact) == details["sourceSha256"], "Template must be a byte-identical copy of Source.aep")
    return artifact


def record_intermediate(run):
    details = source_record(run)
    artifact = check_intermediate(run, details)
    write_record(run / "Intermediate.record.json", {
        "schemaVersion": 1, "file": artifact.name, "sha256": digest(artifact),
    })


def verify(run, target_build):
    details = source_record(run)
    target_major = build_major(target_build)
    source_major = build_major(details["sourceBuild"])
    if details["scenario"] == "older":
        require(target_major == source_major - 1, "Reopen the copy in the previous Adobe major version")
    else:
        require(target_build == details["sourceBuild"], "Use the same Adobe build for this round trip")

    source = run / "Source.aep"
    output = run / "Result.aep"
    check_binary(output, ".aep")
    require(not output.samefile(source), "Result.aep must be independent of Source.aep")
    artifacts = {source.name: details["sourceSha256"], output.name: digest(output)}
    if PROTOCOLS[details["scenario"]] is not None:
        intermediate = check_intermediate(run, details)
        require(not output.samefile(intermediate), "Result.aep must be independent of the intermediate file")
        record = read_object(run / "Intermediate.record.json")
        intermediate_digest = digest(intermediate)
        require(record == {"schemaVersion": 1, "file": intermediate.name, "sha256": intermediate_digest},
                f"{intermediate.name} changed after intermediate recording")
        artifacts[intermediate.name] = intermediate_digest

    before = run / "Before.json"
    after = run / "After.json"
    require(snapshot(before, source.name) == snapshot(after, output.name),
            "Composition settings, layer order or inspected values differ")
    return {
        "artifactCheck": "pass",
        "hostProvenanceVerified": False,
        "scenario": details["scenario"],
        "platform": details["platform"],
        "sourceBuild": details["sourceBuild"],
        "targetBuild": target_build,
        "artifacts": {**artifacts, before.name: details["snapshotSha256"], after.name: digest(after)},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    stages = parser.add_subparsers(dest="stage", required=True)
    source = stages.add_parser("record-source")
    source.add_argument("run", type=Path)
    source.add_argument("scenario", choices=PROTOCOLS)
    source.add_argument("source_build")
    source.add_argument("platform", choices=("windows", "macos"))
    middle = stages.add_parser("record-intermediate")
    middle.add_argument("run", type=Path)
    end = stages.add_parser("verify")
    end.add_argument("run", type=Path)
    end.add_argument("target_build")
    args = parser.parse_args()
    try:
        if args.stage == "record-source":
            record_source(args.run, args.scenario, args.source_build, args.platform)
        elif args.stage == "record-intermediate":
            record_intermediate(args.run)
        else:
            print(json.dumps(verify(args.run, args.target_build), indent=2))
    except (OSError, ValueError, KeyError, TypeError, ET.ParseError) as error:
        parser.exit(1, f"Interchange evidence failed: {error}\n")


if __name__ == "__main__":
    main()
