import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../src/config/schema.js";
import { createScanReport } from "../src/core/report.js";
import { calculateScores } from "../src/core/score.js";
import { maybeUploadReport, UploadError, type FetchLike } from "../src/upload/forge-uploader.js";

const report = createScanReport({
  doctorVersion: "0.1.0",
  generatedAt: "2026-05-12T12:00:00.000Z",
  repository: { root: "/repo", name: "repo" },
  environment: { ci: false, nodeVersion: "v22.22.0", platform: "linux", arch: "x64" },
  stack: {
    monorepo: false,
    frameworks: [],
    languages: [],
    tools: [],
    packageJsonPaths: [],
    lockfiles: [],
    configFiles: [],
  },
  scores: calculateScores([]),
  findings: [],
  scanners: [],
  metadata: {},
});

function createRecordingFetch(status = 200): { fetch: FetchLike; requests: Array<{ url: string; init: RequestInit }> } {
  const requests: Array<{ url: string; init: RequestInit }> = [];
  return {
    requests,
    fetch: (url, init) => {
      requests.push({ url: String(url), init: init ?? {} });
      return Promise.resolve(new Response(JSON.stringify({ scanId: "scan_123" }), { status }));
    },
  };
}

function requestBody(requests: Array<{ url: string; init: RequestInit }>): string {
  const body = requests[0]?.init.body;
  if (typeof body !== "string") {
    throw new Error("Expected request body to be a string");
  }
  return body;
}

describe("Forge uploader", () => {
  it("skips upload unless send or config upload is enabled", async () => {
    const recorder = createRecordingFetch();

    await expect(
      maybeUploadReport({
        report,
        config: DEFAULT_CONFIG,
        send: false,
        offline: false,
        fetch: recorder.fetch,
      }),
    ).resolves.toEqual({ attempted: false });
    expect(recorder.requests).toEqual([]);
  });

  it("offline mode prevents upload even when send is requested", async () => {
    const recorder = createRecordingFetch();

    await expect(
      maybeUploadReport({
        report,
        config: {
          ...DEFAULT_CONFIG,
          upload: {
            enabled: true,
            apiUrl: "https://api.example.test",
            token: "secret-token",
          },
        },
        send: true,
        offline: true,
        fetch: recorder.fetch,
      }),
    ).resolves.toEqual({ attempted: false });
    expect(recorder.requests).toEqual([]);
  });

  it("posts the full report with required headers without putting the token in the body", async () => {
    const recorder = createRecordingFetch();

    await expect(
      maybeUploadReport({
        report,
        config: {
          ...DEFAULT_CONFIG,
          upload: {
            enabled: false,
            apiUrl: "https://api.example.test/base",
            token: "secret-token",
          },
        },
        send: true,
        offline: false,
        fetch: recorder.fetch,
      }),
    ).resolves.toEqual({ attempted: true });

    expect(recorder.requests).toHaveLength(1);
    expect(recorder.requests[0]?.url).toBe("https://api.example.test/v1/doctor/scans");
    expect(recorder.requests[0]?.init.method).toBe("POST");
    expect(recorder.requests[0]?.init.headers).toMatchObject({
      Authorization: "Bearer secret-token",
      "Content-Type": "application/json",
      "User-Agent": "forge-doctor/0.1.0",
    });
    const body = requestBody(recorder.requests);

    expect(JSON.parse(body)).toMatchObject({
      schemaVersion: "forge.doctor.report.v1",
      repository: { name: "repo" },
    });
    expect(body).not.toContain("secret-token");
  });

  it("fails closed when required upload cannot be completed", async () => {
    const recorder = createRecordingFetch(500);

    await expect(
      maybeUploadReport({
        report,
        config: {
          ...DEFAULT_CONFIG,
          upload: {
            enabled: false,
            apiUrl: "https://api.example.test",
            token: "secret-token",
          },
        },
        send: true,
        offline: false,
        fetch: recorder.fetch,
      }),
    ).rejects.toBeInstanceOf(UploadError);
  });
});
