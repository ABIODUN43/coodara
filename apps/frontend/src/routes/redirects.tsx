import { Navigate, useParams, useSearchParams } from "react-router-dom";

/**
 * Redirect helper for legacy /dashboard/organizations/:orgId/repositories/:repoId/analysis paths
 */
export function LegacyRepoAnalysisRedirect() {
  const { repoId } = useParams<{ repoId?: string }>();
  if (repoId) {
    return <Navigate to={`/repositories/${repoId}`} replace />;
  }
  return <Navigate to="/repositories" replace />;
}

/**
 * Redirect helper for legacy /dashboard/organizations/:orgId/repositories/:repoId/architecture paths
 * Preserves orgId, repoId, and query parameters (such as ?tab=studio&component=...)
 */
export function LegacyArchitectureRedirect() {
  const { orgId, repoId } = useParams<{ orgId?: string; repoId?: string }>();
  const [searchParams] = useSearchParams();
  const query = new URLSearchParams(searchParams);
  if (orgId && !query.has("orgId")) query.set("orgId", orgId);
  if (repoId && !query.has("repoId")) query.set("repoId", repoId);
  const searchStr = query.toString() ? `?${query.toString()}` : "";
  return <Navigate to={`/architecture${searchStr}`} replace />;
}

/**
 * Redirect helper for /explorer
 * Preserves available organization and repository query parameters, routing directly to Code Studio.
 */
export function ExplorerRedirect() {
  const [searchParams] = useSearchParams();
  const query = new URLSearchParams(searchParams);
  if (!query.has("tab")) {
    query.set("tab", "studio");
  }
  const searchStr = query.toString() ? `?${query.toString()}` : "";
  return <Navigate to={`/architecture${searchStr}`} replace />;
}
