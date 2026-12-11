export type StoredEventStatus = "processed" | "processing" | "failed";

export function claimDecision(status: StoredEventStatus | null): "process" | "duplicate" | "busy" {
  if (status === null || status === "failed") return "process";
  if (status === "processed") return "duplicate";
  return "busy";
}
