"""Conservative native FaFX effect-preset reader/importer, using pinned py-aep."""
from dataclasses import dataclass
from io import BytesIO
import hashlib
import json
import struct

import py_aep

from py_aep.binary.chunk import read_chunks, write_chunk
from py_aep.binary.mutations import rewrite_owner_tdpi, collect_layer_ref_tdpi_ids
from py_aep.binary.property_chunks import TdmnChunk
from py_aep.data.builtin_effects import BUILTIN_EFFECTS
from py_aep.data.effect_controls import EXPRESSION_CONTROLS


MAX_FFX_BYTES = 64 * 1024 * 1024


class NativePresetUnsupported(ValueError):
    """Valid inspected preset outside the verified native import profile."""


def sha(data):
    return hashlib.sha256(data).hexdigest()


@dataclass
class Node:
    tag: bytes
    form: bytes | None
    body: bytes
    children: list
    pad: bytes

    def encode(self):
        body = self.form + b"".join(c.encode() for c in self.children) if self.form else self.body
        return self.tag + struct.pack(">I", len(body)) + body + self.pad

    def label(self):
        return (self.form or self.tag).decode("ascii", errors="backslashreplace")


def parse_nodes(data, start, end, depth=0):
    if depth > 100:
        raise ValueError("FFX nesting limit exceeded")
    result = []
    while start < end:
        if start+8 > end:
            raise ValueError("Truncated FFX chunk header")
        tag = data[start:start+4]
        size = struct.unpack_from(">I", data, start+4)[0]
        stop = start+8+size
        padded = stop+(size & 1)
        if padded > end:
            raise ValueError("FFX chunk extends outside its parent")
        body = data[start+8:stop]
        form = None
        children = []
        if tag in (b"LIST", b"RIFX"):
            if size < 4:
                raise ValueError("Invalid FFX list size")
            form = body[:4]
            children = parse_nodes(data, start+12, stop, depth+1)
        result.append(Node(tag, form, body if form is None else b"", children, data[stop:padded]))
        start = padded
    return result


def descendants(node):
    yield node
    for child in node.children:
        yield from descendants(child)


def text_field(body):
    return body.split(b"\x00", 1)[0].decode("ascii", errors="strict")


def type_of(match):
    if match in BUILTIN_EFFECTS or match in EXPRESSION_CONTROLS:
        return "backend-built-in"
    if match.startswith("Pseudo/"):
        return "pseudo-effect"
    return "external-or-project-defined"


def read_ffx(data):
    if len(data) < 12 or data[:4] != b"RIFX" or data[8:12] != b"FaFX":
        raise ValueError("Not a native RIFX/FaFX animation preset")
    end = 8+struct.unpack_from(">I", data, 4)[0]
    if not 12 <= end <= len(data):
        raise ValueError("Invalid FFX root extent")
    root, = parse_nodes(data, 0, end)
    tail = data[end:]
    if tail:
        s = tail.decode("utf-8").strip()
        if not (s.startswith("<?xpacket begin=") and s.endswith(('<?xpacket end="w"?>', '<?xpacket end="r"?>'))):
            # Pseudo-effect tools append a JSON descriptor after the RIFF.
            # It is kept opaque, never applied as executable code.
            try:
                meta = json.loads(s)
            except ValueError as exc:
                raise ValueError("Unknown data after FFX root") from exc
            if not isinstance(meta, dict) or "matchname" not in meta or "controlArray" not in meta:
                raise ValueError("Unknown FFX trailer")
    if root.encode()+tail != data:
        raise ValueError("FFX cannot roundtrip exactly")
    return root, tail


def descriptor_signature(part):
    """Ordered parameter IDs and control types, excluding mutable defaults."""
    result = []
    pending = None
    for node in part.children:
        if node.tag == b"tdmn":
            if pending is not None:
                raise ValueError("Missing effect parameter descriptor")
            pending = text_field(node.body)
        elif node.tag == b"pard":
            if pending is None:
                raise ValueError("Unpaired effect parameter descriptor")
            # The pinned typed parser supplies the control type. Decode just
            # this leaf rather than interpreting arbitrary plug-in payloads.
            typed, = read_chunks(BytesIO(node.encode()), len(node.encode()))
            result.append((pending, type(typed).__name__, getattr(typed, "property_control_type", None)))
            pending = None
    if pending is not None:
        raise ValueError("Missing effect parameter descriptor")
    return result


def validate_effect_schema(name, block, schemas, builtin_layer):
    """Bind the path to the descriptor and stored parameter stream.

    Only the supported complete profile is accepted. Parameter match names
    identify the effect independently of the localized/display name. Repeated
    instances must use the exact ordered schema from the first descriptor.
    """
    parts = [n for n in block.children if n.form == b"parT"]
    groups = [n for n in block.children if n.form == b"tdgp"]
    if len(parts) != 1 or len(groups) != 1:
        raise ValueError("Effect block must contain one descriptor and parameter group")
    part, group = parts[0], groups[0]
    descriptor = [text_field(n.body) for n in part.children if n.tag == b"tdmn"]
    values = [text_field(n.body) for n in group.children if n.tag == b"tdmn"]
    if not values or values[-1] != "ADBE Group End":
        raise ValueError("Effect parameter group has no end marker")
    values = values[:-1]
    if (not values or values[0] != name + "-0000" or
            any(n != "ADBE Effect Built In Params" and
                not (n.startswith(name + "-") and n[len(name)+1:].isascii()
                     and n[len(name)+1:].isdigit()) for n in values)):
        raise ValueError("Effect identity does not match parameter match names")
    nested = {text_field(n.body) for n in descendants(group) if n.tag == b"tdmn"} - set(values)
    if not nested <= {"ADBE Group End", "ADBE Effect Mask Parade", "ADBE Effect Mask Opacity", "ADBE Force CPU GPU"}:
        raise ValueError("Unknown nested effect parameter schema")
    if part.children:
        counts = [n for n in part.children if n.tag == b"parn"]
        if (not descriptor or descriptor != values or len(counts) != 1 or
                len(counts[0].body) != 4 or
                struct.unpack(">I", counts[0].body)[0] != len(descriptor) or
                sum(n.tag == b"pard" for n in part.children) != len(descriptor) or
                name in schemas):
            raise ValueError("Effect descriptor does not match parameter schema")
        signature = descriptor_signature(part)
        if type_of(name) == "backend-built-in":
            # Never use the untrusted target project as the reference for a
            # built-in. Compare with the pinned backend's clean definition.
            builtin_layer.effects.add_property(name)
            _, reference = effect_pairs(builtin_layer.effects)[-1]
            raw = serialize_chunk(reference)
            nodes = parse_nodes(raw, 0, len(raw))
            reference_part = next(n for n in nodes[0].children if n.form == b"parT")
            if signature != descriptor_signature(reference_part):
                raise ValueError("Effect descriptor differs from known built-in schema")
        schemas[name] = descriptor
    elif schemas.get(name) != values:
        raise ValueError("Repeated effect does not match first descriptor")


def inspect(data):
    root, tail = read_ffx(data)
    heads = [x for x in root.children if x.tag == b"head"]
    version = struct.unpack_from(">I", heads[0].body, 4)[0] if len(heads)==1 and len(heads[0].body)>=8 else None
    lists = [n for n in root.children if n.form == b"besc"]
    paths, effects, blocks, unknown = [], [], [], []
    if len(lists) == 1:
        for n in lists[0].children:
            if n.form == b"tdsp":
                paths.append([text_field(x.body) for x in descendants(n) if x.tag == b"tdmn"])
            elif n.form == b"sspc":
                blocks.append(n)
            elif n.form not in (None, b"tdsp"):
                unknown.append(n.label())
    real = [p for p in paths if p != ["ADBE End of path sentinel"]]
    effect_only = (len(lists) == 1 and len(heads) == 1 and len(root.children) == 2
                   and all(n.form in (b"tdsp",b"sspc") or n.tag in (b"beso",b"tdsn") for n in lists[0].children)
                   and len(real) == len(blocks) and bool(blocks)
                   and all(len(p)==2 and p[0]=="ADBE Effect Parade" and p[1] for p in real)
                   and paths[-1:] == [["ADBE End of path sentinel"]] and not unknown
                   )
    if effect_only and version is not None and version >= 92:
        schemas = {}
        try:
            clean = py_aep.new(platform="windows")
            comp = clean.project.root_folder.add_comp("Schema", 16, 16, 1, 1, 30)
            builtin_layer = comp.add_solid([0, 0, 0], "Schema", 16, 16)
            for p, b in zip(real, blocks):
                validate_effect_schema(p[1], b, schemas, builtin_layer)
        except (ValueError, AttributeError, KeyError, IndexError, TypeError, NotImplementedError, struct.error) as exc:
            effect_only = False
            unknown.append(str(exc))
    if effect_only:
        for p, b in zip(real, blocks):
            effects.append({"matchName": p[1], "dependencyKind": type_of(p[1]),
                            "effectBlockSha256": sha(b.encode()), "effectBlockBytes": len(b.encode()),
                            "keyframeDataChunks": sum(n.tag==b"ldat" for n in descendants(b)),
                            "hasOpaquePluginData": any(n.tag==b"sdat" for n in descendants(b))})
    return {"format": "open-mograph-ffx-inspection/1", "sha256": sha(data),
            "bytes": len(data), "fileFormatVersion": version, "trailerBytes": len(tail),
            "trailerType": "XMP" if tail.startswith(b"<?xpacket") else "pseudo-effect-json" if tail else "none",
            "byteIdenticalRoundtrip": True, "targetPaths": real, "effectBlocks": len(blocks),
            "effectOnlyCandidate": effect_only, "effects": effects,
            "unpairedOrPropertyGroups": unknown, "pluginExecutionVerified": False}, blocks


def serialize_chunk(chunk):
    buf = BytesIO()
    write_chunk(buf, chunk)
    return buf.getvalue()


def effect_pairs(group):
    chunks = group._tdgp.chunks
    result = []
    name = None
    for ch in chunks:
        if ch.chunk_type == "tdmn":
            name = ch.value
        elif getattr(ch, "list_type", None) == "sspc" and name:
            result.append((name,ch))
            name = None
    return result


def effect_hashes(group):
    return [(name, sha(serialize_chunk(chunk))) for name, chunk in effect_pairs(group)]


def chunk_leaves(chunk):
    if hasattr(chunk, "chunks"):
        for child in chunk.chunks:
            yield from chunk_leaves(child)
    else:
        yield chunk


def apply_native(app, layer, data, allow_external=False):
    """Attach complete effect blocks only, and return read-back predicate.

    Exact same file-format version / internal timebase; no property-path or
    partial/combined presets, implicit layer references, repeated definitions,
    or unknown chunk encoding changes. Repeated effects require a single first descriptor. No plug-in execution.
    """
    report, blocks = inspect(data)
    if not report["effectOnlyCandidate"] or report["fileFormatVersion"] != app._head.file_format_version:
        raise NativePresetUnsupported("Native FFX import requires a complete effect-only preset matching the AEP file format")
    if report["fileFormatVersion"] < 92:
        raise NativePresetUnsupported("Legacy FFX name encoding is not supported for native application")
    if type(allow_external) is not bool:
        raise ValueError("allowExternal must be boolean")
    if not allow_external and any(e["dependencyKind"]!="backend-built-in" for e in report["effects"]):
        raise NativePresetUnsupported("External or pseudo-effect dependency: require explicit allowExternal or use AE host")
    # Existing definitions can have a different parameter layout. Fail closed
    # rather than silently combining definitions from different plugin versions.
    existing = set()
    for c in app.project.compositions:
        for l in c.layers:
            try:
                existing.update(e.match_name for e in l.effects.properties)
            except AttributeError:
                continue
    existing.update(app.project.effect_names)
    if existing.intersection(e["matchName"] for e in report["effects"]):
        raise NativePresetUnsupported("Preset effect already defined in target project; use AE host or a fresh project")
    group = layer.effects
    group._ensure_materialized()
    before = [(name, sha(serialize_chunk(ch))) for name,ch in effect_pairs(group)]
    expected = []
    declared = set()
    for e, block in zip(report["effects"], blocks):
        name = e["matchName"]
        raw = block.encode()
        chunk, = read_chunks(BytesIO(raw), len(raw))
        if serialize_chunk(chunk) != raw:
            raise NativePresetUnsupported("Typed effect chunk parse/serialize changed bytes")
        full = any(getattr(ch,"list_type",None)=="parT" and ch.chunks for ch in chunk.chunks)
        if name not in declared and not full:
            raise NativePresetUnsupported("First effect instance has no full parameter descriptor")
        if name in declared and full:
            raise NativePresetUnsupported("Repeated effect has multiple definitions; use AE host")
        declared.add(name)
        if collect_layer_ref_tdpi_ids(chunk):
            raise NativePresetUnsupported("Preset contains layer references; use AE host")
        if any(ch._time_base not in (0, layer.containing_comp._cdta.internal_timebase)
               for ch in chunk_leaves(chunk) if ch.chunk_type=="tdb4"):
            raise NativePresetUnsupported("Preset and target composition timebases differ; use AE host")
        # Only owner references are rewritten. Key times, values, descriptor
        # bytes, arbitrary plugin data, easing and expressions remain untouched.
        rewrite_owner_tdpi(chunk, layer.id)
        expected.append((name, sha(serialize_chunk(chunk))))
        group._attach_effect(TdmnChunk(value=name), chunk, name)
    cid,lid=layer.containing_comp.id,layer.id
    def verify(parsed):
        c=next(c for c in parsed.project.compositions if c.id==cid)
        new=next(l for l in c.layers if l.id==lid)
        actual=[(name,sha(serialize_chunk(ch))) for name,ch in effect_pairs(new.effects)]
        return actual==before+expected and [e.match_name for e in new.effects.properties]==[n for n,_ in actual]
    return verify, expected, report
