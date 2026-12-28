"""Availability of the inputs required by the architecture health scorer."""

import json


def graph_is_complete(payload: dict) -> bool:
    """Require an explicit, consistent completeness declaration. Legacy graphs are unknown."""
    metadata = payload.get("completeness")
    nodes, edges = payload.get("nodes"), payload.get("edges")
    if not isinstance(nodes, list) or not isinstance(edges, list):
        return False
    if any(not isinstance(n, dict) or not isinstance(n.get("id"), str) or not n["id"] for n in nodes):
        return False
    if any(not isinstance(e, dict) or not isinstance(e.get("source"), str) or not e["source"]
           or not isinstance(e.get("target"), str) or not e["target"] for e in edges):
        return False
    if len({n["id"] for n in nodes}) != len(nodes):
        return False
    if len({(e["source"], e["target"], str(e.get("kind", "import"))) for e in edges}) != len(edges):
        return False
    return (
        isinstance(metadata, dict) and metadata.get("complete") is True
        and isinstance(nodes, list) and bool(nodes) and isinstance(edges, list)
        and metadata.get("node_count") == len(nodes)
        and metadata.get("edge_count") == len(edges)
    )


def stored_graph_is_complete(graph: str | None) -> bool:
    try:
        payload = json.loads(graph or "null")
        return isinstance(payload, dict) and graph_is_complete(payload)
    except (ValueError, TypeError):
        return False


def score_inputs_available(metrics: object | None, graph_complete: bool = False) -> bool:
    return (
        graph_complete and metrics is not None
        and getattr(metrics, "maintainability", None) is not None
        and getattr(metrics, "complexity", None) is not None
    )
