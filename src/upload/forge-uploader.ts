import type { DoctorConfig } from "../config/schema.js";
import type { ScanReport } from "../core/types.js";

export type FetchLike = (url: string | URL, init?: RequestInit) => Promise<Response>;

export type MaybeUploadOptions = {
  report: ScanReport;
  config: DoctorConfig;
  send: boolean;
  offline: boolean;
  fetch?: FetchLike;
};

export type UploadResult = {
  attempted: boolean;
};

export class UploadError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "UploadError";
  }
}

function endpointFromApiUrl(apiUrl: string): string {
  return `${new URL(apiUrl).origin}/v1/doctor/scans`;
}

export async function maybeUploadReport(options: MaybeUploadOptions): Promise<UploadResult> {
  const shouldUpload = options.send || options.config.upload.enabled;
  if (!shouldUpload || options.offline) {
    return { attempted: false };
  }

  const apiUrl = options.config.upload.apiUrl;
  const token = options.config.upload.token;
  if (apiUrl === undefined || token === undefined) {
    throw new UploadError("Forge upload requires an API URL and token.");
  }

  const fetchImpl = options.fetch ?? fetch;
  const body = JSON.stringify(options.report);

  let response: Response;
  try {
    response = await fetchImpl(endpointFromApiUrl(apiUrl), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": `forge-doctor/${options.report.doctorVersion}`,
      },
      body,
    });
  } catch (error) {
    throw new UploadError("Forge upload request failed.", error);
  }

  if (!response.ok) {
    throw new UploadError(`Forge upload failed with status ${String(response.status)}.`);
  }

  return { attempted: true };
}
