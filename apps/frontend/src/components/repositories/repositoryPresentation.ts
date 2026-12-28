export function repositoryDate(value: string | null | undefined) {
  if (!value || Number.isNaN(Date.parse(value))) return "Unavailable";
  return new Date(value).toLocaleString(undefined, {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  });
}

export function repositoryStatus(status: string | null | undefined) {
  switch (status) {
    case "pending": return "Pending";
    case "queued": return "Queued";
    case "running": return "Running";
    case "completed": return "Completed";
    case "failed": return "Failed";
    case "cancelled": return "Cancelled";
    default: return "Unavailable";
  }
}

export function severityGroup(severity: string) {
  switch (severity.toLowerCase()) {
    case "critical": case "high": return "risk";
    case "warning": case "warn": case "medium": return "warning";
    case "info": case "low": return "info";
    default: return "unknown";
  }
}
