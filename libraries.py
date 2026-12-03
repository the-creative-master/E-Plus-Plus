"""
E++ 1.5b1 — custom libraries, in Python.

The Python half of js/custom-libraries.js. It reads and writes the same files:

    .cenppl   readable source: the library definition in a `note [@cenppl ...]`
              header, then the program that uses it.
    .lepp     the same .cenppl sealed in the 1.2 vault container.

`epp.py` imports this module to learn the words a library teaches; the
`build` module turns a saved library into the three files a release carries.

Nothing here is a second dialect: a library body is ordinary E++ and it is run
by the same interpreter as the program that calls it.
"""

from __future__ import annotations

import json
import os
import re
import sys
from typing import Any, Dict, List, Optional, Tuple

from lexer import (EppDiagnosticError, is_vault, load_epp, key_from_hex, open_vault,
                   random_key, save_epp, vault_fingerprint)

HEADER_MARK = "@cenppl"
FORMAT_VERSION = 1
KINDS = ("function", "statement", "condition", "value")
LIBRARY_FOLDER = "libraries"

# A feature's first word may not be one E++ already uses as a statement, or the
# built-in statement would always win and the library could never be called.
RESERVED_STARTS = {
    "add", "let", "define", "set", "change", "say", "display", "show", "print",
    "ask", "wait", "sleep", "create", "link", "put", "play", "pause", "resume",
    "cancel", "delete", "remove", "library", "if", "otherwise", "else",
    "repeat", "while", "forever", "stop", "break", "note", "increase",
    "decrease", "python", "loopback", "check", "end",
}

# A value may be quoted ("roll a die") or a bare word (kind=statement), so a
# hand-written header stays readable.
_ATTRIBUTE_RE = re.compile(r'([A-Za-z][A-Za-z0-9_-]*)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([A-Za-z0-9_-]+))')


def _unescape(text: str) -> str:
    return text.replace('\\"', '"').replace("\\\\", "\\")


def _attributes(text: str) -> Dict[str, str]:
    found: Dict[str, str] = {}
    for name, quoted, bare in _ATTRIBUTE_RE.findall(text):
        found[name.lower()] = _unescape(quoted if quoted else bare)
    return found


def _quote(value: str) -> str:
    return '"' + str(value).replace("\\", "\\\\").replace('"', '\\"') + '"'


def read_header(source: str) -> Optional[Dict[str, Any]]:
    """Reads the `note [@cenppl ...]` header from the top of a file.

    Returns None when the file has no header and is therefore an ordinary
    .enppl program.
    """
    lines = str(source).split("\n")
    definition: Dict[str, Any] = {
        "format": FORMAT_VERSION, "name": "", "version": "1.0",
        "description": "", "uses": [], "features": [],
    }
    found = False
    body_start = 0
    note_re = re.compile(r"^\s*note\s*\[(.*)\]\s*$")

    for index, line in enumerate(lines):
        note = note_re.match(line)
        if not note:
            if line.strip() == "":
                body_start = index + 1
                continue
            break
        content = note.group(1).strip()
        if not content.startswith(HEADER_MARK):
            break
        found = True
        body_start = index + 1
        rest = content[len(HEADER_MARK):].strip()

        number = re.match(r"^(\d+)\b", rest)
        if number:
            definition["format"] = int(number.group(1))
            rest = rest[number.end():].strip()
            if not rest:
                continue
        verb_match = re.match(r"^([A-Za-z]+)", rest)
        verb = verb_match.group(1).lower() if verb_match else ""
        tail = rest[len(verb):].strip()

        if verb not in ("uses", "feature"):
            loose = _attributes(rest)
            if any(key in loose for key in ("name", "version", "description")):
                for key in ("name", "version", "description"):
                    if key in loose:
                        definition[key] = loose[key]
                continue
            attributes = _attributes(tail)
            if "value" in attributes:
                definition[verb] = attributes["value"]
            continue

        if verb == "uses":
            definition["uses"] = [name.strip().strip('"\'') for name in tail.split(",") if name.strip()]
            continue

        attributes = _attributes(tail)
        name_match = re.match(r'^"((?:[^"\\]|\\.)*)"', tail)
        if not name_match:
            continue
        definition["features"].append({
            "feature": _unescape(name_match.group(1)),
            "kind": (attributes.get("kind") or "function").lower(),
            "description": attributes.get("description", ""),
            "example": attributes.get("example", ""),
        })

    if not found:
        return None
    definition["bodyStart"] = body_start
    definition["body"] = "\n".join(lines[body_start:])
    return definition


def write_header(definition: Dict[str, Any]) -> str:
    """The header lines for a definition, ready for the top of a .cenppl."""
    name = str(definition.get("name") or "Library")
    if not re.match(r"^[A-Za-z][A-Za-z0-9 _-]*$", name):
        raise ValueError("A custom library name starts with a letter and uses letters, "
                         "numbers, spaces, hyphens or underscores.")
    lines = ["note [" + HEADER_MARK + " %d name=%s version=%s]" % (
        FORMAT_VERSION, _quote(name), _quote(definition.get("version") or "1.0"))]
    if definition.get("description"):
        lines.append("note [" + HEADER_MARK + " description=" + _quote(definition["description"]) + "]")
    if definition.get("uses"):
        lines.append("note [" + HEADER_MARK + " uses " + ", ".join(definition["uses"]) + "]")
    for feature in definition.get("features", []):
        kind = str(feature.get("kind") or "function").lower()
        if kind not in KINDS:
            kind = "function"
        line = "note [" + HEADER_MARK + " feature " + _quote(feature.get("feature", "")) + " kind=" + kind
        if feature.get("description"):
            line += " description=" + _quote(feature["description"])
        if feature.get("example"):
            line += " example=" + _quote(feature["example"])
        lines.append(line + "]")
    return "\n".join(lines) + "\n"


def build_cenppl(definition: Dict[str, Any], program: Optional[str] = None) -> str:
    """A .cenppl file: the header, the feature bodies, then a program using it."""
    bodies = write_feature_bodies(definition)
    if program is None:
        program = "add library " + _quote(definition.get("name", "Library")) + "\n" + \
            "say \"This file defines the library above. Put your own program under it.\"\n"
    note = ("note [This is a .cenppl file: the library definition above, then the program that uses it.]")
    parts = [write_header(definition), ""]
    if bodies:
        parts.extend([bodies, ""])
    parts.extend([note, "", str(program or "")])
    return "\n".join(parts)


def feature_bodies(definition: Dict[str, Any]) -> Dict[str, str]:
    """Every feature's body, keyed by its lowercased words.

    The body is ordinary E++ and lives in a fenced block under its feature
    header line, so the file stays readable without a second file format.
    """
    bodies: Dict[str, str] = {}
    current: Optional[str] = None
    for line in str(definition.get("body") or "").split("\n"):
        opener = re.match(r"^\s*feature\s+\"((?:[^\"\\]|\\.)*)\"\s*:\s*$", line)
        if opener:
            current = _unescape(opener.group(1)).lower()
            bodies[current] = ""
            continue
        if current is not None and line.strip() == "end feature":
            current = None
            continue
        if current is not None:
            bodies[current] += line + "\n"
    return {name: body.strip("\n") for name, body in bodies.items() if body.strip()}


def write_feature_bodies(definition: Dict[str, Any]) -> str:
    """The definition's bodies as the fenced blocks feature_bodies reads."""
    blocks = []
    for feature in definition.get("features", []):
        if not feature.get("body"):
            continue
        blocks.append("feature " + _quote(feature["feature"]) + ":")
        blocks.append(str(feature["body"]).strip("\n"))
        blocks.append("end feature")
        blocks.append("")
    return "\n".join(blocks)


def cenppl_program(source: str) -> str:
    definition = read_header(source)
    return source if definition is None else definition["body"]


def validate(definition: Optional[Dict[str, Any]], known_libraries: Optional[set] = None) -> List[Dict[str, str]]:
    """Returns a list of problems; empty means the definition is finished."""
    problems: List[Dict[str, str]] = []

    def problem(field: str, message: str) -> None:
        problems.append({"field": field, "message": message})

    name = str((definition or {}).get("name") or "").strip()
    if not name:
        problem("name", "Give the library a name, for example: Dice.")
    elif not re.match(r"^[A-Za-z][A-Za-z0-9 _-]*$", name):
        problem("name", "A library name starts with a letter and uses letters, numbers, "
                        "spaces, hyphens or underscores.")
    elif len(name) > 40:
        problem("name", "Keep the library name to 40 characters or fewer.")

    features = (definition or {}).get("features") or []
    if not features:
        problem("features", "A custom library needs at least one feature, or it teaches E++ nothing.")

    seen = set()
    for index, feature in enumerate(features):
        label = "Feature %d" % (index + 1)
        text = str(feature.get("feature") or "").strip()
        if not text:
            problem("features", label + " needs words, for example: roll a die.")
        elif len(text) > 80:
            problem("features", label + " is too long: keep it to 80 characters.")
        elif text.lower() in seen:
            problem("features", label + ' repeats "' + text + '".')
        elif not re.match(r"^[A-Za-z][A-Za-z0-9 '\"_-]*$", text):
            problem("features", label + " uses a character E++ cannot match: " + repr(text))
        elif text.split()[0].lower() in RESERVED_STARTS:
            problem("features", label + ' starts with "' + text.split()[0] +
                    '", which is already an E++ statement. Start with your own word instead, '
                    'for example: "roll a die".')
        seen.add(text.lower())
        if str(feature.get("kind") or "").lower() not in KINDS:
            problem("features", label + " must be a function, statement, condition or value.")

    if known_libraries is not None:
        for library in (definition or {}).get("uses") or []:
            if library.lower() not in known_libraries:
                problem("uses", 'There is no library called "' + library + '" to build on.')

    return problems


# ------------------------------------------------------------------
# Sealing and opening (.cenppl <-> .lepp)
# ------------------------------------------------------------------

def is_sealed(text: str) -> bool:
    return is_vault(text)


def seal(cenppl_text: str, key: Optional[bytes] = None) -> Dict[str, str]:
    """Seals a .cenppl into a .lepp. The key is never stored in the file."""
    definition = read_header(cenppl_text)
    if definition is None:
        raise ValueError("A .lepp library has to start with its @cenppl header.")
    problems = validate(definition)
    if problems:
        raise ValueError(problems[0]["message"])
    chosen = key or random_key()
    return {
        "text": save_epp(cenppl_text, chosen),
        "name": definition["name"],
        "key": chosen.hex(),
        "fingerprint": vault_fingerprint(chosen),
    }


def open_library(lepp_text: str, key_hex: str) -> str:
    return load_epp(lepp_text, key_from_hex(key_hex), "<library>")


# ------------------------------------------------------------------
# The libraries folder
# ------------------------------------------------------------------

def library_folder(root: str = ".") -> str:
    return os.path.join(root, LIBRARY_FOLDER)


def list_folder(root: str = ".") -> List[Dict[str, str]]:
    """Every .lepp/.cenppl in the libraries folder, sorted by name."""
    folder = library_folder(root)
    if not os.path.isdir(folder):
        return []
    found = []
    for name in sorted(os.listdir(folder), key=str.lower):
        path = os.path.join(folder, name)
        if not os.path.isfile(path):
            continue
        lowered = name.lower()
        if lowered.endswith(".lepp"):
            kind = "lepp"
        elif lowered.endswith(".cenppl"):
            kind = "cenppl"
        else:
            continue
        found.append({"name": os.path.splitext(name)[0], "file": name, "kind": kind})
    return found


def load_folder(root: str = ".", keys: Optional[List[str]] = None) -> Dict[str, Any]:
    """Loads every library it can open. Missing keys are reported, not fatal."""
    loaded, skipped = [], []
    keys = keys or []
    for entry in list_folder(root):
        path = os.path.join(library_folder(root), entry["file"])
        try:
            text = open(path, encoding="utf-8").read()
            loaded.append(load_text(text, entry["name"], keys=keys))
        except (OSError, ValueError, EppDiagnosticError) as error:
            skipped.append({"file": entry["file"], "error": str(error)})
    return {"loaded": loaded, "skipped": skipped, "entries": list_folder(root)}


def load_text(text: str, name: str, keys: Optional[List[str]] = None) -> Dict[str, Any]:
    """Reads a library's definition, sealed or not, and returns it."""
    sealed = is_sealed(text)
    source = text
    if sealed:
        if not keys:
            raise EppDiagnosticError(
                code="E059", name="Key Does Not Open This Project", filename=name,
                line=1, col=1, source_line="",
                reason='The library "' + name + '" is sealed, so it needs its key.',
                help_msg="Open it once in the Studio that saved it, or pass --key.")
        last: Optional[Exception] = None
        for key in keys:
            try:
                source = open_library(text, key)
                break
            except EppDiagnosticError as error:
                last = error
                continue
        else:
            raise last or EppDiagnosticError(
                code="E059", name="Key Does Not Open This Project", filename=name,
                line=1, col=1, source_line="",
                reason="None of the keys opens this library.",
                help_msg="Use the key that saved it: --key <64 hex>.")
    definition = read_header(source)
    if definition is None:
        raise EppDiagnosticError(
            code="E056", name="Not An E++ Project", filename=name, line=1, col=1, source_line="",
            reason='"' + name + '" is not an E++ library.',
            help_msg="A library starts with a note [@cenppl ...] header, or is a sealed .lepp.")
    problems = validate(definition)
    if problems:
        raise EppDiagnosticError(
            code="E057", name="Damaged Project File", filename=name, line=1, col=1, source_line="",
            reason='The library "' + name + '" is not finished: ' + problems[0]["message"],
            help_msg="Open the .cenppl in the library creator and save it again.")
    definition["sealed"] = sealed
    return {"name": definition["name"], "definition": definition, "sealed": sealed}


# ------------------------------------------------------------------
# Teaching the interpreter a library's words
# ------------------------------------------------------------------

def import_line(definition: Dict[str, Any]) -> str:
    return "add library " + _quote(definition.get("name", ""))


def feature_index(definition: Dict[str, Any]) -> List[Tuple[str, str]]:
    """[(phrase, kind)] longest phrase first, so a call picks the best match."""
    features = [(str(feature["feature"]).lower(), str(feature.get("kind") or "function").lower())
                for feature in definition.get("features", []) if feature.get("feature")]
    return sorted(features, key=lambda item: len(item[0]), reverse=True)


def substitute_arguments(body: str, values: List[Any]) -> str:
    """Replaces `it`, `second` and `third` with the call's arguments."""

    def literal(value: Any) -> str:
        if isinstance(value, bool):
            return "true" if value else "false"
        if isinstance(value, (int, float)):
            return str(value)
        return '"' + str(value).replace("\\", "\\\\").replace('"', '\\"') + '"'

    replacements = {
        "it": literal(values[0]) if len(values) > 0 else '""',
        "second": literal(values[1]) if len(values) > 1 else '""',
        "third": literal(values[2]) if len(values) > 2 else '""',
    }
    return re.sub(r"\b(it|second|third)\b",
                  lambda match: replacements[match.group(1).lower()], body, flags=re.IGNORECASE)


def to_json(definition: Dict[str, Any]) -> str:
    return json.dumps(definition, indent=2, ensure_ascii=False)


# ------------------------------------------------------------------
# python3 libraries.py — the library creator, on the command line
# ------------------------------------------------------------------

USAGE = """E++ 1.5b2 library creator

    python3 libraries.py new NAME [-o NAME.cenppl] [--description TEXT]
    python3 libraries.py check FILE.cenppl
    python3 libraries.py seal FILE.cenppl [-o NAME.lepp] [--key HEX]
    python3 libraries.py open FILE.lepp [--key HEX] [-o FILE.cenppl]
    python3 libraries.py list [DIR]
    python3 libraries.py install FILE.lepp [-o libraries/] [--key HEX]
    python3 libraries.py add-feature FILE.cenppl "phrase" [--kind statement] [--body TEXT]
"""

TEMPLATE = '''add library "{name}"
say "Your library works."
'''


def _new_definition(name: str, description: str = "") -> Dict[str, Any]:
    return {
        "format": FORMAT_VERSION, "name": name, "version": "1.0",
        "description": description or (name + " — a custom E++ library."),
        "uses": [],
        "features": [{
            "feature": "hello from " + name.lower(),
            "kind": "statement",
            "description": "A first feature. Give it a body, or replace it.",
            "body": 'say "Hello from the ' + name + ' library!"',
        }],
    }


def main(argv: Optional[List[str]] = None) -> int:
    import argparse

    parser = argparse.ArgumentParser(prog="libraries.py", add_help=True,
                                     description="Create, seal and install E++ custom libraries.")
    parser.add_argument("command", nargs="?", default="help",
                        choices=["help", "new", "check", "seal", "open", "list", "install", "add-feature"])
    parser.add_argument("target", nargs="?")
    parser.add_argument("-o", "--out")
    parser.add_argument("--key")
    parser.add_argument("--name")
    parser.add_argument("--description", default="")
    parser.add_argument("--kind", default="statement", choices=list(KINDS))
    parser.add_argument("--body", default="")
    args = parser.parse_args(argv)

    if args.command in ("help", None):
        print(USAGE)
        return 0

    if args.command == "new":
        if not args.target:
            print("A library needs a name: python3 libraries.py new Dice", file=sys.stderr)
            return 2
        definition = _new_definition(args.target, args.description)
        text = build_cenppl(definition, TEMPLATE.format(name=args.target))
        out = args.out or args.target + ".cenppl"
        with open(out, "w", encoding="utf-8") as handle:
            handle.write(text)
        print("Wrote " + out)
        print("Next: python3 libraries.py seal " + out)
        return 0

    if args.command == "check":
        if not args.target:
            print("Name a .cenppl file to check.", file=sys.stderr)
            return 2
        with open(args.target, encoding="utf-8") as handle:
            definition = read_header(handle.read())
        if definition is None:
            print("That file has no @cenppl header, so it is not a library.", file=sys.stderr)
            return 1
        problems = validate(definition)
        if problems:
            for problem in problems:
                print(problem["field"] + ": " + problem["message"], file=sys.stderr)
            return 1
        print(definition["name"] + " is ready: " + ", ".join(f["feature"] for f in definition["features"]))
        return 0

    if args.command == "seal":
        if not args.target:
            print("Name a .cenppl file to seal.", file=sys.stderr)
            return 2
        with open(args.target, encoding="utf-8") as handle:
            cenppl = handle.read()
        key = bytes.fromhex(args.key) if args.key else None
        try:
            sealed = seal(cenppl, key)
        except ValueError as error:
            print(str(error), file=sys.stderr)
            return 1
        out = args.out or os.path.splitext(args.target)[0] + ".lepp"
        with open(out, "w", encoding="utf-8") as handle:
            handle.write(sealed["text"])
        print("Sealed " + args.target + " -> " + out)
        print("Key (hex):  " + sealed["key"])
        print("Fingerprint: " + sealed["fingerprint"])
        print("Keep the key: E++ needs it to open the library.")
        return 0

    if args.command == "open":
        if not args.target:
            print("Name a .lepp file to open.", file=sys.stderr)
            return 2
        with open(args.target, encoding="utf-8") as handle:
            text = handle.read()
        if not args.key:
            print("A .lepp is sealed: pass --key <64 hex>.", file=sys.stderr)
            return 2
        try:
            cenppl = open_library(text, args.key)
        except EppDiagnosticError as error:
            print(str(error), file=sys.stderr)
            return 1
        if args.out:
            with open(args.out, "w", encoding="utf-8") as handle:
                handle.write(cenppl)
            print("Wrote " + args.out)
        else:
            print(cenppl)
        return 0

    if args.command == "list":
        root = args.target or "."
        entries = list_folder(root)
        if not entries:
            print("No libraries in " + os.path.join(root, LIBRARY_FOLDER) + ".")
            return 0
        for entry in entries:
            print(entry["name"] + "  (" + entry["kind"] + ")  " + entry["file"])
        return 0

    if args.command == "install":
        if not args.target:
            print("Name a .lepp to install.", file=sys.stderr)
            return 2
        folder = args.out or LIBRARY_FOLDER
        os.makedirs(folder, exist_ok=True)
        destination = os.path.join(folder, os.path.basename(args.target))
        with open(args.target, "r", encoding="utf-8") as handle:
            text = handle.read()
        with open(destination, "w", encoding="utf-8") as handle:
            handle.write(text)
        print("Installed " + destination)
        print("E++ finds it by name: add library \"%s\"" % os.path.splitext(os.path.basename(args.target))[0])
        return 0

    if args.command == "add-feature":
        if not args.target or not args.name:
            print('Name the file and the words: python3 libraries.py add-feature Dice.cenppl "roll a die"',
                  file=sys.stderr)
            return 2
        with open(args.target, encoding="utf-8") as handle:
            original = handle.read()
        definition = read_header(original)
        if definition is None:
            print("That file has no @cenppl header.", file=sys.stderr)
            return 1
        program = definition["body"]
        bodies = feature_bodies(definition)
        definition["features"].append({"feature": args.name, "kind": args.kind,
                                       "body": args.body or 'say "' + args.name + '"'})
        for feature in definition["features"]:
            if feature["feature"].lower() in bodies and not feature.get("body"):
                feature["body"] = bodies[feature["feature"].lower()]
        text = build_cenppl(definition, program)
        with open(args.target, "w", encoding="utf-8") as handle:
            handle.write(text)
        print("Added " + args.name + " to " + args.target)
        return 0

    print(USAGE)
    return 0


if __name__ == "__main__":
    import sys
    sys.exit(main())
