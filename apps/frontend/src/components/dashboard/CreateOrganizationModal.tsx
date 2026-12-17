import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Building2, Loader2, X } from "lucide-react";

import { createOrganization as createOrganizationApi } from "@/api/organizations";
import { useOptionalDashboardActionContext } from "@/context/DashboardActionContext";
import { useProject } from "@/context/ProjectContext";
import type { CreateOrganizationRequest, Organization } from "@/types/organization";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function toSuggestedSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getOrganizationErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (
      error as {
        response?: {
          status?: number;
          data?: {
            detail?: unknown;
          };
        };
      }
    ).response;

    const detail = response?.data?.detail;

    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }

    if (Array.isArray(detail)) {
      const messages = detail
        .map((item) => {
          if (
            typeof item === "object" &&
            item !== null &&
            "msg" in item &&
            typeof item.msg === "string"
          ) {
            return item.msg;
          }
          return null;
        })
        .filter((msg): msg is string => msg !== null);

      if (messages.length > 0) {
        return messages.join(", ");
      }
    }

    if (response?.status === 409) {
      return "An organization with that slug already exists. Choose a different slug or leave it blank.";
    }
    if (response?.status === 401) {
      return "Your session has expired. Please sign in again.";
    }
    if (response?.status === 403) {
      return "You do not have permission to create an organization.";
    }
    if (response?.status === 422) {
      return "Please check the organization details and try again.";
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Unable to create organization. Please try again.";
}

interface CreateOrganizationModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  onCreated?: (organization: Organization) => void;
}

export function CreateOrganizationModal({
  isOpen: controlledOpen,
  onClose: controlledClose,
  onCreated,
}: CreateOrganizationModalProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const projectContext = useProject();
  const actionContext = useOptionalDashboardActionContext();

  const isOpen =
    controlledOpen !== undefined
      ? controlledOpen
      : (actionContext?.isCreateOrganizationOpen ?? false);

  const handleClose = () => {
    if (submitting) {
      return;
    }
    if (controlledClose) {
      controlledClose();
    } else {
      actionContext?.closeCreateOrganization();
    }
  };

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const suggestedSlug = useMemo(() => toSuggestedSlug(name), [name]);

  useEffect(() => {
    if (!isOpen) {
      setName("");
      setSlug("");
      setDescription("");
      setErrorMessage(null);
      setSubmitting(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) {
        event.preventDefault();
        if (controlledClose) {
          controlledClose();
        } else {
          actionContext?.closeCreateOrganization();
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, submitting, controlledClose, actionContext]);

  if (!isOpen) {
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    const trimmedName = name.trim();
    const normalizedSlug = slug.trim().toLowerCase();
    const trimmedDescription = description.trim();

    if (trimmedName.length < 2) {
      setErrorMessage("Organization name must be at least 2 characters.");
      return;
    }

    if (trimmedName.length > 255) {
      setErrorMessage("Organization name must be 255 characters or fewer.");
      return;
    }

    if (normalizedSlug) {
      if (normalizedSlug.length < 2) {
        setErrorMessage("Organization slug must be at least 2 characters.");
        return;
      }
      if (!SLUG_PATTERN.test(normalizedSlug)) {
        setErrorMessage(
          "Slug may only contain lowercase letters, numbers, and single hyphens.",
        );
        return;
      }
      const duplicateSlug = projectContext.organizations?.some(
        (org) => org.slug?.toLowerCase() === normalizedSlug,
      );
      if (duplicateSlug) {
        setErrorMessage(
          "An organization with this slug already exists. Choose another slug or leave it blank.",
        );
        return;
      }
    }

    const payload: CreateOrganizationRequest = {
      name: trimmedName,
      ...(normalizedSlug ? { slug: normalizedSlug } : {}),
      ...(trimmedDescription ? { description: trimmedDescription } : {}),
    };

    setSubmitting(true);
    setErrorMessage(null);

    try {
      let created: Organization;

      if (typeof projectContext.createOrganization === "function") {
        created = await projectContext.createOrganization(payload);
      } else {
        created = await createOrganizationApi(payload);
        projectContext.setActiveProject?.(created);
        await projectContext.refetch?.();
      }

      if (controlledClose) {
        controlledClose();
      } else {
        actionContext?.closeCreateOrganization();
      }

      onCreated?.(created);

      if (location.pathname !== "/repositories") {
        navigate("/repositories");
      }
    } catch (error) {
      setErrorMessage(getOrganizationErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-organization-title"
        className="w-full max-w-[440px] rounded-[14px] border border-[var(--cd-border)] bg-[var(--cd-surface)] p-[22px] shadow-[0_16px_40px_rgba(20,20,30,0.16)]"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--cd-accent-soft)] text-[var(--cd-accent)]">
              <Building2 className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="create-organization-title"
                className="text-[15px] font-semibold text-[var(--cd-ink)]"
              >
                Create Organization
              </h2>
              <p className="text-[11.5px] text-[var(--cd-ink-soft)]">
                Create a workspace to connect and analyze repositories.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            aria-label="Close"
            className="cursor-pointer rounded-md p-1 text-[var(--cd-ink-faint)] hover:bg-[var(--cd-sunken)] hover:text-[var(--cd-ink)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Error banner */}
        {errorMessage && (
          <div
            role="alert"
            className="mb-3 rounded-lg border border-[var(--cd-risk)]/30 bg-[var(--cd-risk-bg)] px-3 py-2 text-[12px] text-[var(--cd-risk)]"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-3.5" noValidate>
          {/* Organization Name */}
          <div>
            <label
              htmlFor="organization-name-input"
              className="mb-1 block text-[12px] font-medium text-[var(--cd-ink)]"
            >
              Organization name <span className="text-[var(--cd-risk)]">*</span>
            </label>
            <input
              id="organization-name-input"
              type="text"
              autoFocus
              required
              minLength={2}
              maxLength={255}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (errorMessage) {
                  setErrorMessage(null);
                }
              }}
              disabled={submitting}
              placeholder="e.g. Acme Engineering"
              className="w-full rounded-lg border border-[var(--cd-border)] bg-[var(--cd-bg)] px-3 py-2 text-[13px] text-[var(--cd-ink)] outline-none placeholder:text-[var(--cd-ink-faint)] focus:border-[var(--cd-accent)] disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>

          {/* Optional Slug */}
          <div>
            <label
              htmlFor="organization-slug-input"
              className="mb-1 flex items-center justify-between text-[12px] font-medium text-[var(--cd-ink)]"
            >
              <span>Slug</span>
              <span className="text-[11px] font-normal text-[var(--cd-ink-faint)]">
                Optional (auto-generated if blank)
              </span>
            </label>
            <input
              id="organization-slug-input"
              type="text"
              maxLength={255}
              value={slug}
              onChange={(event) => {
                setSlug(event.target.value);
                if (errorMessage) {
                  setErrorMessage(null);
                }
              }}
              disabled={submitting}
              placeholder={suggestedSlug ? `${suggestedSlug}-xxxxxx` : "e.g. acme-engineering"}
              className="w-full rounded-lg border border-[var(--cd-border)] bg-[var(--cd-bg)] px-3 py-2 font-mono text-[12.5px] text-[var(--cd-ink)] outline-none placeholder:text-[var(--cd-ink-faint)] focus:border-[var(--cd-accent)] disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>

          {/* Optional Description */}
          <div>
            <label
              htmlFor="organization-description-input"
              className="mb-1 flex items-center justify-between text-[12px] font-medium text-[var(--cd-ink)]"
            >
              <span>Description</span>
              <span className="text-[11px] font-normal text-[var(--cd-ink-faint)]">
                Optional
              </span>
            </label>
            <textarea
              id="organization-description-input"
              rows={2}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              disabled={submitting}
              placeholder="Core platform services and architecture"
              className="w-full resize-none rounded-lg border border-[var(--cd-border)] bg-[var(--cd-bg)] px-3 py-2 text-[12.5px] text-[var(--cd-ink)] outline-none placeholder:text-[var(--cd-ink-faint)] focus:border-[var(--cd-accent)] disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>

          {/* Actions */}
          <div className="mt-4 flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="cursor-pointer rounded-lg px-3.5 py-2 text-[12.5px] font-medium text-[var(--cd-ink-soft)] hover:bg-[var(--cd-sunken)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cd-accent)] px-3.5 py-2 text-[12.5px] font-medium text-white hover:bg-[var(--cd-accent-hover)] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{submitting ? "Creating..." : "Create Organization"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
