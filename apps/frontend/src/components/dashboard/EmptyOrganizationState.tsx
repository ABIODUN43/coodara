import { useState } from "react";
import { Building2, Plus } from "lucide-react";

import { CreateOrganizationModal } from "@/components/dashboard/CreateOrganizationModal";
import { useOptionalDashboardActionContext } from "@/context/DashboardActionContext";
import { useProject } from "@/context/ProjectContext";

interface EmptyOrganizationStateProps {
  message?: string;
  description?: string;
}

export function EmptyOrganizationState({
  message = "Select or create an organization first.",
  description = "Organizations keep your repositories, architecture maps, findings, and lab experiments scoped to a workspace.",
}: EmptyOrganizationStateProps) {
  const { organizations, setActiveProject, error: orgError } = useProject();
  const actionContext = useOptionalDashboardActionContext();
  const [fallbackModalOpen, setFallbackModalOpen] = useState(false);

  const handleOpenCreate = () => {
    if (actionContext) {
      actionContext.openCreateOrganization();
    } else {
      setFallbackModalOpen(true);
    }
  };

  return (
    <>
      <div className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-surface)] p-8 text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-[10px] bg-[var(--cd-accent-soft)] text-[var(--cd-accent)]">
          <Building2 className="h-5 w-5" />
        </div>

        <h2 className="text-[15px] font-semibold text-[var(--cd-ink)]">
          {message}
        </h2>

        <p className="mx-auto mt-1.5 max-w-md text-[12.5px] leading-relaxed text-[var(--cd-ink-soft)]">
          {description}
        </p>

        {orgError && (
          <p className="mx-auto mt-2 max-w-md text-[12px] text-[var(--cd-risk)]">
            {orgError}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cd-accent)] px-4 py-2 text-[12.5px] font-medium text-white shadow-xs transition-colors hover:bg-[var(--cd-accent-hover)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Organization</span>
          </button>
        </div>

        {organizations && organizations.length > 0 && (
          <div className="mx-auto mt-6 max-w-md border-t border-[var(--cd-border-soft)] pt-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--cd-ink-faint)]">
              Or select an existing organization
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {organizations.map((org) => (
                <button
                  key={org.id}
                  type="button"
                  onClick={() => setActiveProject(org)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cd-border)] bg-[var(--cd-bg)] px-3 py-1.5 text-[12px] font-medium text-[var(--cd-ink)] transition-colors hover:border-[var(--cd-accent)] hover:text-[var(--cd-accent)]"
                >
                  <Building2 className="h-3 w-3 text-[var(--cd-ink-faint)]" />
                  <span>{org.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {!actionContext && (
        <CreateOrganizationModal
          isOpen={fallbackModalOpen}
          onClose={() => setFallbackModalOpen(false)}
        />
      )}
    </>
  );
}
