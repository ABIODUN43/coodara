"""Attach evidence from the repository's configured boundary rules."""
import hashlib
import json
from app.architecture.rule_engine import ArchitectureRuleEngine


def rule_configuration_version(rules) -> str:
    config = sorted((str(r.id), str(r.rule_type), str(r.source_pattern), str(r.target_pattern),
                     str(r.severity), str(r.rationale)) for r in rules)
    return hashlib.sha256(json.dumps(config).encode()).hexdigest()


def apply_boundary_rules(edges: list[dict], rules: list) -> list[dict]:
    """Only a matching configured rule establishes a violation."""
    valid_edges = [edge for edge in edges if isinstance(edge, dict)]
    violations = ArchitectureRuleEngine().evaluate_rules(rules, valid_edges)
    rule_types = {rule.id: rule.rule_type for rule in rules}
    reasons: dict[tuple[str, str], dict[str, list[str]]] = {}
    for violation in violations:
        pair = (violation.source_component, violation.target_component)
        # The interface rule examines filenames, so its verdict is inferred.
        source = "heuristic" if rule_types.get(violation.rule_id) == "require_interface" else "authoritative"
        reasons.setdefault(pair, {}).setdefault(source, []).append(violation.rationale)
    result = []
    for edge in valid_edges:
        evidence = reasons.get((edge.get("source"), edge.get("target")), {})
        if edge.get("boundary_source") == "authoritative" and edge.get("boundary_status") == "violates_boundary" and "authoritative" not in evidence:
            result.append(edge)
            continue
        source = "authoritative" if "authoritative" in evidence else "heuristic"
        if evidence:
            result.append({**edge, "boundary_status": "violates_boundary",
                           "is_intentional": False, "boundary_source": source,
                           "rationale": "\\n".join(dict.fromkeys(evidence[source]))})
        else:
            result.append(edge)
    return result
