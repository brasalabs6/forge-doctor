import { basename } from "node:path";
import type { RepositoryInfo } from "../core/types.js";
import type { EnvironmentVariables } from "./environment-detector.js";

export type DetectRepositoryOptions = {
  root: string;
  env?: EnvironmentVariables;
};

type GitHubRepository = {
  owner: string;
  repo: string;
};

function parseGitHubRepository(value: string | undefined): GitHubRepository | undefined {
  if (value === undefined) return undefined;
  const parts = value.split("/");
  const owner = parts[0];
  const repo = parts[1];
  if (parts.length !== 2 || owner === undefined || owner.length === 0 || repo === undefined || repo.length === 0) {
    return undefined;
  }
  return { owner, repo };
}

function parseBranch(ref: string | undefined): string | undefined {
  if (ref === undefined || ref.length === 0) return undefined;
  return ref.startsWith("refs/heads/") ? ref.slice("refs/heads/".length) : ref;
}

export function detectRepository(options: DetectRepositoryOptions): RepositoryInfo {
  const env = options.env ?? process.env;
  const githubRepository = parseGitHubRepository(env.GITHUB_REPOSITORY);
  const repository: RepositoryInfo = {
    root: options.root,
    name: basename(options.root),
  };

  if (githubRepository !== undefined) {
    const git: NonNullable<RepositoryInfo["git"]> = {
      provider: "github",
      owner: githubRepository.owner,
      repo: githubRepository.repo,
    };
    const branch = parseBranch(env.GITHUB_REF);
    if (branch !== undefined) git.branch = branch;
    if (env.GITHUB_SHA !== undefined) git.sha = env.GITHUB_SHA;
    repository.git = git;
  }

  if (env.FORGE_REPOSITORY_ID !== undefined || env.FORGE_INSTALLATION_ID !== undefined) {
    const forge: NonNullable<RepositoryInfo["forge"]> = {};
    if (env.FORGE_REPOSITORY_ID !== undefined) forge.repositoryId = env.FORGE_REPOSITORY_ID;
    if (env.FORGE_INSTALLATION_ID !== undefined) forge.installationId = env.FORGE_INSTALLATION_ID;
    repository.forge = forge;
  }

  return repository;
}
