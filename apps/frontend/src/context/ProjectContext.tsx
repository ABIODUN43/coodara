import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  createOrganization as createOrganizationApi,
  listOrganizations,
} from "@/api/organizations";
import { AuthContext } from "@/context/AuthContext";
import type {
  CreateOrganizationRequest,
  Organization,
} from "@/types/organization";

interface ProjectContextValue {
  organizations: Organization[];
  activeProject: Organization | null;
  setActiveProject: (org: Organization) => void;
  setActiveProjectById: (orgId: number | string) => void;
  createOrganization: (payload: CreateOrganizationRequest) => Promise<Organization>;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

const ProjectContext = createContext<ProjectContextValue | undefined>(undefined);

export const SAVED_ORG_KEY = "coodara_active_organization_id";

function readSavedOrgId(): string | null {
  try {
    return localStorage.getItem(SAVED_ORG_KEY);
  } catch {
    return null;
  }
}

function writeSavedOrgId(orgId: number | string | null): void {
  try {
    if (orgId !== null && orgId !== undefined && orgId !== "") {
      localStorage.setItem(SAVED_ORG_KEY, String(orgId));
    } else {
      localStorage.removeItem(SAVED_ORG_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function ProjectProvider({ children }: { children: ReactNode }) {
  const auth = useContext(AuthContext);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [activeProject, setActiveProjectState] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadSeqRef = useRef(0);

  const load = useCallback(async () => {
    const requestSeq = ++loadSeqRef.current;
    setLoading(true);
    setError(null);

    try {
      const orgs = await listOrganizations();
      if (requestSeq !== loadSeqRef.current) {
        return;
      }

      setOrganizations(orgs);

      const savedId = readSavedOrgId();
      setActiveProjectState((prev) => {
        const prevMatch = prev
          ? orgs.find((o) => String(o.id) === String(prev.id))
          : undefined;
        const savedMatch = savedId
          ? orgs.find((o) => String(o.id) === savedId)
          : undefined;
        const next = prevMatch ?? savedMatch ?? orgs[0] ?? null;
        writeSavedOrgId(next ? next.id : null);
        return next;
      });
    } catch {
      if (requestSeq !== loadSeqRef.current) {
        return;
      }
      setOrganizations([]);
      setActiveProjectState(null);
      setError("Couldn't load organizations.");
    } finally {
      if (requestSeq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const hasAuthProvider = Boolean(auth);
  const authUserId = auth?.user?.id;
  const authLoading = auth?.loading ?? false;
  const isAuthenticated = auth ? auth.isAuthenticated : true;

  useEffect(() => {
    if (hasAuthProvider && authLoading) {
      return;
    }

    if (!isAuthenticated) {
      loadSeqRef.current += 1;
      setOrganizations([]);
      setActiveProjectState(null);
      setError(null);
      setLoading(false);
      writeSavedOrgId(null);
      return;
    }

    void load();
  }, [hasAuthProvider, authLoading, authUserId, isAuthenticated, load]);

  const setActiveProject = useCallback((org: Organization) => {
    if (org?.id !== undefined && org?.id !== null) {
      writeSavedOrgId(org.id);
    }
    setActiveProjectState(org);
  }, []);

  const setActiveProjectById = useCallback(
    (orgId: number | string) => {
      const matched = organizations.find((o) => String(o.id) === String(orgId));
      if (matched) {
        setActiveProject(matched);
      }
    },
    [organizations, setActiveProject],
  );

  const createOrganization = useCallback(
    async (payload: CreateOrganizationRequest): Promise<Organization> => {
      const created = await createOrganizationApi(payload);

      let refreshedOrgs: Organization[];
      try {
        refreshedOrgs = await listOrganizations();
      } catch {
        refreshedOrgs = [];
      }

      const matchedCreated =
        refreshedOrgs.find((o) => String(o.id) === String(created.id)) ?? created;

      const nextOrgs =
        refreshedOrgs.some((o) => String(o.id) === String(created.id))
          ? refreshedOrgs
          : [...refreshedOrgs, matchedCreated];

      loadSeqRef.current += 1;
      setOrganizations(nextOrgs);
      setError(null);
      setLoading(false);
      setActiveProject(matchedCreated);

      return matchedCreated;
    },
    [setActiveProject],
  );

  return (
    <ProjectContext.Provider
      value={{
        organizations,
        activeProject,
        setActiveProject,
        setActiveProjectById,
        createOrganization,
        loading,
        error,
        refetch: load,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error("useProject must be used within a ProjectProvider");
  return ctx;
}