"""Comprueba que las listas blancas de telemetría cumplen el contrato.

Compara `ALLOWED` del front (`guardrail.ts`) y del back (`telemetry/router.py`) con
`docs/telemetry/event-schemas.json`. Termina con código 1 si algo no cuadra.

Uso, desde cualquier carpeta: python3 scripts/check_telemetry_allowlist.py
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHEMA = ROOT / "docs/telemetry/event-schemas.json"
FRONT = ROOT / "uis/backoffice/services/guardrail.ts"
BACK = ROOT / "services/telemetry/router.py"

# Los mide el backend: el front no los envía
BACKEND_ONLY = {"api_latency_recorded", "api_error_recorded"}


def read_allowlist(path: Path) -> dict[str, set[str]]:
    """Lee `STOCK` y `ALLOWED` del código; sirve para TypeScript y para Python."""
    text = path.read_text(encoding="utf-8")
    stock = re.search(r"^(?:const )?STOCK = [\[{](.*?)[\]}]", text, re.M | re.S)
    allowed = re.search(r"^(?:const )?ALLOWED\b[^=]*= \{\n(.*?)^\}", text, re.M | re.S)
    if not stock or not allowed:
        sys.exit(f"No encuentro STOCK o ALLOWED en {path.relative_to(ROOT)}")

    # Cada evento llega hasta el siguiente, aunque ocupe varias líneas
    parts = re.split(r'^\s+"?(\w+)"?:', allowed[1], flags=re.M)[1:]
    common = set(re.findall(r'"(\w+)"', stock[1]))
    return {
        event: set(re.findall(r'"(\w+)"', fields)) | (common if "STOCK" in fields else set())
        for event, fields in zip(parts[::2], parts[1::2])
    }


def read_schema() -> dict[str, dict]:
    """Devuelve el esquema de `properties` de cada evento que envía el front."""
    definitions = json.loads(SCHEMA.read_text(encoding="utf-8"))["definitions"]
    events = {}
    for definition in definitions.values():
        fields = definition.get("properties", {})
        if "event_type" in fields and "properties" in fields:
            events[fields["event_type"]["const"]] = fields["properties"]
    return {name: schema for name, schema in events.items() if name not in BACKEND_ONLY}


def check(name: str, allowlist: dict[str, set[str]], schema: dict[str, dict]) -> list[str]:
    """Compara una lista con el esquema y devuelve los problemas encontrados."""
    problems = [f"{name}: falta el evento {e}" for e in sorted(schema.keys() - allowlist.keys())]
    problems += [f"{name}: {e} no está en el esquema" for e in sorted(allowlist.keys() - schema.keys())]
    for event in sorted(schema.keys() & allowlist.keys()):
        extra = allowlist[event] - schema[event]["properties"].keys()
        missing = set(schema[event].get("required", [])) - allowlist[event]
        problems += [f"{name}: {event} permite {p}, que no está en el esquema" for p in sorted(extra)]
        problems += [f"{name}: a {event} le falta {p}, que es obligatoria" for p in sorted(missing)]
    return problems


def main() -> int:
    """Ejecuta todas las comprobaciones e imprime el resultado."""
    schema, front, back = read_schema(), read_allowlist(FRONT), read_allowlist(BACK)
    problems = check("front", front, schema) + check("back", back, schema)
    for event in sorted(front.keys() & back.keys()):
        if front[event] != back[event]:
            difference = ", ".join(sorted(front[event] ^ back[event]))
            problems.append(f"front y back no coinciden en {event}: {difference}")

    if problems:
        print("\n".join(problems))
        return 1
    print(f"Listas blancas correctas: {len(schema)} eventos")
    return 0


if __name__ == "__main__":
    sys.exit(main())
