import type { Asset, SimulationReport, SimulationRequest } from "./types";

const apiBase = (import.meta.env.VITE_API_BASE_URL?.trim() || "/api/v1").replace(/\/+$/, "");

function serverMessage(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  if ("message" in body && typeof body.message === "string") return body.message.trim() || undefined;
  if (!("detail" in body)) return undefined;

  const detail = body.detail;
  if (typeof detail === "string") return detail.trim() || undefined;
  if (!Array.isArray(detail)) return undefined;

  const firstIssue: unknown = detail[0];
  if (typeof firstIssue !== "object" || firstIssue === null ||
      !("msg" in firstIssue) || typeof firstIssue.msg !== "string") return undefined;

  const issueMessage = firstIssue.msg.replace(/^Value error,\s*/i, "").trim();
  return issueMessage ? "Невалидни параметри. " + issueMessage : undefined;
}

async function requestJson<T>(path: string, options: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(apiBase + path, options);
  } catch (cause) {
    if (options.signal?.aborted) throw cause;
    throw new Error("Няма връзка със сървъра за симулации.", { cause });
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch (cause) {
    if (options.signal?.aborted) throw cause;
    if (response.ok) throw new Error("Сървърът върна невалиден JSON отговор.", { cause });
  }

  if (!response.ok) {
    const errorMessage = body === undefined && response.status >= 500
      ? "Сървърът за симулации е недостъпен."
      : "Заявката не успя (HTTP " + response.status + ").";
    throw new Error(serverMessage(body) ?? errorMessage);
  }

  return body as T;
}

export function getAssets(signal?: AbortSignal): Promise<Asset[]> {
  return requestJson<Asset[]>("/assets", { signal });
}

export function runSimulation(request: SimulationRequest, signal?: AbortSignal): Promise<SimulationReport> {
  return requestJson<SimulationReport>("/simulations/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal,
  });
}

export function getSimulationReport(id: string, signal?: AbortSignal): Promise<SimulationReport> {
  return requestJson<SimulationReport>("/simulations/" + encodeURIComponent(id), { signal });
}
