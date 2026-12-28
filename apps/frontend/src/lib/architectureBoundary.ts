import type { ArchitectureEdge } from "@/types/architecture";

// A supplied heuristic source takes precedence over the inferred status.
export function boundaryClassification(edge: Pick<ArchitectureEdge, "boundary_status" | "boundary_source">) {
  if (edge.boundary_source === "heuristic") return "inferred";
  if (edge.boundary_source !== "authoritative" && edge.boundary_status !== "untracked") return "unknown";
  if (edge.boundary_status === "violates_boundary") return "violation";
  if (edge.boundary_status === "intentional") return "intentional";
  if (edge.boundary_status === "untracked") return "untracked";
  return "unknown";
}
