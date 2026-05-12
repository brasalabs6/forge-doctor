# forge-doctor — SPECS.md

> Especificação do MVP 1 do `forge-doctor`, o CLI de health check, compliance e coleta de sinais técnicos para repositórios conectados ao Forge.

## 1. Resumo

O `forge-doctor` é um CLI open source para escanear repositórios, identificar problemas de saúde técnica, compliance, configuração, dependências e readiness de projeto, gerando um relatório local e, opcionalmente, enviando os resultados para a API do Forge.

No contexto da plataforma Forge, o `forge-doctor` funciona como um scanner instalável em cada repositório conectado ao dashboard. Ele pode ser executado localmente por desenvolvedores ou dentro de pipelines, especialmente GitHub Actions, e deve produzir outputs padronizados para consumo humano, automações, dashboard e agents.

O MVP 1 deve ser simples, rápido, confiável, offline-first e útil mesmo sem integração com o Forge.

---

## 2. Contexto do Forge

O Forge é um control plane de engenharia para operar agentes de IA de forma governada dentro do GitHub. Ele transforma automações LLM soltas em fluxos auditáveis, com coleta de contexto, prompts versionados, execução controlada, validação por schema, limites de efeito e registro de evidências.

O `forge-doctor` complementa essa visão ao produzir diagnósticos técnicos padronizados dos repositórios, permitindo que o Forge:

- visualize saúde técnica por repositório;
- gere issues e tasks a partir de findings;
- priorize correções por severidade e categoria;
- alimente agents com contexto estruturado;
- valide readiness antes de executar workflows;
- acompanhe evolução de compliance ao longo do tempo;
- execute scans em CI sem exigir dependência do dashboard.

---

## 3. Objetivos do MVP 1

### 3.1 Objetivos principais

O MVP 1 deve entregar:

1. CLI standalone instalável via npm.
2. Comando `scan` funcional.
3. Detecção automática de stack.
4. Scanner de compliance básico.
5. Scanner de `package.json` e package manager.
6. Scanner básico de TypeScript config.
7. Scanner de variáveis de ambiente.
8. Scanner básico de GitHub Actions.
9. Relatório no terminal.
10. Output JSON estável.
11. Upload opcional para a API do Forge.
12. Configuração por arquivo `.forge/doctor.yml`.
13. Modo `--offline` e comportamento seguro por padrão.

### 3.2 Objetivos secundários

1. Ser rápido o bastante para rodar em todo push.
2. Ter arquitetura interna preparada para novos scanners.
3. Ser fácil de debugar localmente.
4. Ter saída previsível para automações.
5. Ser útil para projetos React, TypeScript, NestJS, Vite e Cloudflare Workers.

---

## 4. Não objetivos do MVP 1

O MVP 1 não deve tentar resolver tudo.

Fora de escopo inicial:

- SAST profundo.
- Correção automática de código.
- Execução de agents.
- Análise semântica com LLM.
- Vulnerability scanning completo via OSV/Trivy.
- Secrets scanning completo via Gitleaks.
- Análise avançada de arquitetura com dependency graph completo.
- Bundle analysis de Vite.
- Lighthouse CI.
- Cobertura de testes real.
- Integração profunda com GitHub API.
- Criação automática de issues.
- SARIF.
- SBOM.
- Monorepo analysis avançado.

Essas capacidades devem ser consideradas para MVPs seguintes.

---

## 5. Personas

### 5.1 Desenvolvedor local

Quer rodar:

```bash
forge-doctor scan
```

E entender rapidamente se o projeto está saudável.

### 5.2 Maintainer

Quer validar padrões mínimos antes de aceitar PRs.

### 5.3 Platform Engineer

Quer padronizar compliance entre vários repositórios.

### 5.4 Forge Dashboard

Quer receber payloads estruturados para exibir saúde técnica, histórico, issues e tasks.

### 5.5 Forge Agent

Quer consumir findings com evidências e instruções suficientes para propor fixes.

---

## 6. Instalação

### 6.1 Execução sem instalação

```bash
npx forge-doctor scan
```

### 6.2 Instalação local no projeto

```bash
pnpm add -D forge-doctor
```

### 6.3 Script recomendado

```json
{
  "scripts": {
    "doctor": "forge-doctor scan"
  }
}
```

### 6.4 Execução em CI

```bash
pnpm forge-doctor scan --json --output forge-report.json
```

### 6.5 Execução com upload

```bash
forge-doctor scan --send
```

---

## 7. Comandos do MVP 1

## 7.1 `forge-doctor scan`

Executa o scan do repositório atual.

```bash
forge-doctor scan [path]
```

Se `path` for omitido, usa o diretório atual.

### Flags

| Flag | Descrição |
|---|---|
| `--json` | Imprime relatório JSON no stdout |
| `--output <file>` | Salva relatório em arquivo |
| `--send` | Envia resultado para Forge API |
| `--api-url <url>` | Define API URL |
| `--token <token>` | Token de autenticação explícito |
| `--offline` | Desativa chamadas de rede |
| `--config <file>` | Usa arquivo de config customizado |
| `--level <level>` | `quick`, `standard` ou `deep`; no MVP 1 todos mapeiam para `quick` com warning |
| `--fail-on <severity>` | Define severidade mínima para exit code 1 |
| `--include <list>` | Executa apenas categorias informadas |
| `--exclude <list>` | Exclui categorias informadas |
| `--no-color` | Desativa cores no terminal |
| `--verbose` | Logs detalhados |
| `--debug` | Logs internos para debug |

### Exemplo

```bash
forge-doctor scan --fail-on high
```

---

## 7.2 `forge-doctor init`

Cria configuração inicial.

```bash
forge-doctor init
```

Gera:

```txt
.forge/doctor.yml
```

Se o arquivo já existir, o CLI deve perguntar antes de sobrescrever, exceto quando usado com `--yes`.

### Flags

| Flag | Descrição |
|---|---|
| `--yes` | Não pergunta confirmação |
| `--profile <name>` | Gera config inicial para `react`, `nestjs`, `vite`, `workers` ou `default` |

---

## 7.3 `forge-doctor version`

Mostra versão do CLI.

```bash
forge-doctor version
```

---

## 8. Arquivo de configuração

Local padrão:

```txt
.forge/doctor.yml
```

Exemplo mínimo:

```yaml
version: 1

project:
  name: auto

scan:
  ignores:
    - '**/.git/**'
    - '**/node_modules/**'
    - '**/dist/**'
    - '**/build/**'
    - '**/.next/**'
    - '**/.turbo/**'
    - '**/coverage/**'
    - '**/.wrangler/**'
    - '**/.cache/**'
    - '**/.test-tmp/**'

compliance:
  requiredFiles:
    - README.md
    - .gitignore
    - .env.example
  package:
    requiredScripts:
      - lint
      - test
      - typecheck
      - build
    requiredFields:
      - packageManager
  env:
    requireExampleForUsedVars: true

thresholds:
  failOn: critical

upload:
  enabled: false
```

---

## 9. Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `FORGE_API_URL` | URL da API Forge |
| `FORGE_TOKEN` | Token de autenticação |
| `FORGE_REPOSITORY_ID` | ID interno do repo no Forge |
| `FORGE_INSTALLATION_ID` | ID da instalação GitHub App, quando disponível |
| `FORGE_DOCTOR_CONFIG` | Caminho alternativo para config |
| `CI` | Detecta execução em CI |
| `GITHUB_ACTIONS` | Detecta GitHub Actions |
| `GITHUB_REPOSITORY` | Owner/repo |
| `GITHUB_SHA` | Commit SHA |
| `GITHUB_REF` | Ref atual |
| `GITHUB_RUN_ID` | Run ID |
| `GITHUB_RUN_ATTEMPT` | Run attempt |

Prioridade de config:

1. Flags de CLI.
2. Variáveis de ambiente.
3. `.forge/doctor.yml`.
4. Defaults internos.

---

## 10. Exit codes

| Código | Significado |
|---|---|
| `0` | Scan concluído sem findings acima do threshold |
| `1` | Findings encontrados acima do threshold configurado |
| `2` | Erro de uso do CLI |
| `3` | Erro interno inesperado |
| `4` | Falha de upload, quando `--send` for obrigatório |

Por padrão, o scan não deve falhar o CI por findings. Para falhar CI, usar:

```bash
forge-doctor scan --fail-on high
```

---

## 11. Arquitetura interna

## 11.1 Componentes principais

```txt
forge-doctor
├─ cli
├─ config loader
├─ repo detector
├─ file indexer
├─ scanner registry
├─ scanners
├─ finding normalizer
├─ score engine
├─ reporters
├─ uploader
└─ cache
```

## 11.2 Fluxo de execução

```txt
start
 ├─ parse args
 ├─ load config
 ├─ detect environment
 ├─ create file index
 ├─ detect stack
 ├─ run scanners
 ├─ normalize findings
 ├─ calculate score
 ├─ render output
 ├─ write output file, if requested
 ├─ upload, if requested
 └─ exit with correct code
```

---

## 12. Estrutura sugerida de pacotes

Para o MVP 1, pode ser um único pacote npm.

```txt
packages/forge-doctor
├─ src
│  ├─ cli.ts
│  ├─ index.ts
│  ├─ config
│  │  ├─ load-config.ts
│  │  └─ schema.ts
│  ├─ core
│  │  ├─ scan-context.ts
│  │  ├─ scanner.ts
│  │  ├─ finding.ts
│  │  ├─ score.ts
│  │  └─ severity.ts
│  ├─ indexer
│  │  ├─ create-file-index.ts
│  │  └─ ignore.ts
│  ├─ detectors
│  │  ├─ stack-detector.ts
│  │  ├─ package-manager-detector.ts
│  │  └─ ci-detector.ts
│  ├─ scanners
│  │  ├─ compliance-scanner.ts
│  │  ├─ package-scanner.ts
│  │  ├─ typescript-scanner.ts
│  │  ├─ env-scanner.ts
│  │  └─ github-actions-scanner.ts
│  ├─ reporters
│  │  ├─ terminal-reporter.ts
│  │  └─ json-reporter.ts
│  ├─ upload
│  │  └─ forge-uploader.ts
│  └─ utils
├─ package.json
├─ tsconfig.json
└─ README.md
```

---

## 13. Modelo de dados

## 13.1 `ScanReport`

```ts
export type ScanReport = {
  schemaVersion: "forge.doctor.report.v1"
  doctorVersion: string
  generatedAt: string
  repository: RepositoryInfo
  environment: ScanEnvironment
  stack: StackFingerprint
  summary: ScanSummary
  scores: ScoreSet
  findings: Finding[]
  scanners: ScannerRun[]
  metadata: Record<string, unknown>
}
```

## 13.2 `RepositoryInfo`

```ts
export type RepositoryInfo = {
  root: string
  name?: string
  git?: {
    remoteUrl?: string
    provider?: "github" | "gitlab" | "bitbucket" | "unknown"
    owner?: string
    repo?: string
    branch?: string
    sha?: string
    dirty?: boolean
  }
  forge?: {
    repositoryId?: string
    installationId?: string
  }
}
```

## 13.3 `ScanEnvironment`

```ts
export type ScanEnvironment = {
  ci: boolean
  provider?: "github-actions" | "unknown"
  nodeVersion: string
  platform: string
  arch: string
}
```

## 13.4 `StackFingerprint`

```ts
export type StackFingerprint = {
  packageManager?: "pnpm" | "npm" | "yarn" | "bun" | "unknown"
  monorepo: boolean
  frameworks: Array<"react" | "vite" | "nestjs" | "cloudflare-workers" | "unknown">
  languages: Array<"typescript" | "javascript">
  tools: Array<string>
  packageJsonPaths: string[]
  lockfiles: string[]
  configFiles: string[]
}
```

## 13.5 `Finding`

```ts
export type Finding = {
  id: string
  ruleId: string
  scanner: string
  category:
    | "compliance"
    | "dependencies"
    | "typescript"
    | "environment"
    | "ci"
    | "framework"
    | "maintainability"
  severity: "critical" | "high" | "medium" | "low" | "info"
  confidence: "high" | "medium" | "low"
  title: string
  description: string
  file?: string
  startLine?: number
  endLine?: number
  evidence?: Record<string, unknown>
  recommendation?: string
  fix?: {
    kind: "manual" | "agent"
    instructions: string
    risk: "low" | "medium" | "high"
  }
}
```

## 13.6 `ScannerRun`

```ts
export type ScannerRun = {
  id: string
  title: string
  status: "passed" | "failed" | "skipped"
  durationMs: number
  findingsCount: number
  error?: string
}
```

## 13.7 `ScanSummary`

```ts
export type ScanSummary = {
  totalFindings: number
  bySeverity: Record<string, number>
  byCategory: Record<string, number>
  passedScanners: number
  failedScanners: number
  skippedScanners: number
}
```

## 13.8 `ScoreSet`

```ts
export type ScoreSet = {
  overall: number
  categories: Record<string, number>
}
```

---

## 14. Scanners do MVP 1

# 14.1 Stack detector

## Objetivo

Detectar características técnicas do repositório para orientar os demais scanners.

## Inputs

- `package.json`
- lockfiles
- arquivos de configuração
- estrutura de diretórios

## Detecções

### Package manager

| Arquivo | Resultado |
|---|---|
| `pnpm-lock.yaml` | `pnpm` |
| `package-lock.json` | `npm` |
| `yarn.lock` | `yarn` |
| `bun.lockb` ou `bun.lock` | `bun` |

Se mais de um lockfile existir, gerar finding.

### Monorepo

Detectar por:

- `pnpm-workspace.yaml`
- `turbo.json`
- `nx.json`
- `lerna.json`
- campo `workspaces` em `package.json`

### Frameworks

| Framework | Sinais |
|---|---|
| React | dependency `react`, arquivos `.tsx` |
| Vite | dependency `vite`, `vite.config.*` |
| NestJS | dependency `@nestjs/core`, `nest-cli.json` |
| Cloudflare Workers | `wrangler.toml`, `wrangler.json`, `wrangler.jsonc`, dependency `wrangler` ou `@cloudflare/workers-types` |

---

# 14.2 Compliance scanner

## Objetivo

Validar se o repositório possui estrutura mínima de operação.

## Regras padrão

### `compliance/required-file-missing`

Arquivos recomendados:

```txt
README.md
.gitignore
.env.example
```

Se ausente, criar finding.

Severidade padrão:

| Arquivo | Severidade |
|---|---|
| `README.md` | medium |
| `.gitignore` | high |
| `.env.example` | medium |

### `compliance/missing-package-script`

Scripts recomendados:

```txt
lint
test
typecheck
build
```

Severidade:

| Script | Severidade |
|---|---|
| `build` | high |
| `typecheck` | medium |
| `test` | medium |
| `lint` | medium |

### `compliance/missing-package-field`

Campos recomendados:

```txt
packageManager
engines.node
```

Severidade:

| Campo | Severidade |
|---|---|
| `packageManager` | medium |
| `engines.node` | low |

### `compliance/missing-forge-config`

Se `.forge/doctor.yml` não existir, gerar finding `info`, com recomendação para rodar:

```bash
forge-doctor init
```

---

# 14.3 Package scanner

## Objetivo

Validar sinais básicos de saúde de dependências sem executar auditoria externa.

## Regras

### `package/multiple-lockfiles`

Se detectar mais de um lockfile:

```txt
pnpm-lock.yaml
package-lock.json
yarn.lock
bun.lockb
bun.lock
```

Severidade: `high`.

### `package/package-manager-mismatch`

Se `packageManager` em `package.json` indicar um gerenciador diferente do lockfile encontrado.

Severidade: `high`.

Exemplo:

```json
{
  "packageManager": "pnpm@9.0.0"
}
```

Mas existe `package-lock.json`.

### `package/missing-lockfile`

Se existir `package.json`, mas nenhum lockfile.

Severidade: `medium`.

### `package/private-missing-for-app`

Se o repositório parecer app e `private` não for `true`.

Heurística:

- possui Vite, NestJS ou Workers;
- não possui campo `bin`;
- não parece pacote publicado.

Severidade: `low`.

### `package/suspicious-script`

Detectar scripts perigosos ou suspeitos:

- `postinstall`
- `preinstall`
- `prepare`

Severidade: `info` no MVP 1.

Não acusar como vulnerabilidade; apenas informar que scripts lifecycle existem.

---

# 14.4 TypeScript scanner

## Objetivo

Validar configuração TypeScript básica.

## Inputs

- `tsconfig.json`
- `tsconfig.*.json`
- `package.json`

## Regras

### `typescript/missing-tsconfig`

Se projeto possui TypeScript, mas não possui `tsconfig.json`.

Severidade: `high`.

### `typescript/strict-disabled`

Se `compilerOptions.strict` for `false` ou ausente.

Severidade: `medium`.

### `typescript/no-implicit-any-disabled`

Se `compilerOptions.noImplicitAny` for `false` explicitamente.

Severidade: `medium`.

### `typescript/allow-js-enabled`

Se `compilerOptions.allowJs` for `true`.

Severidade: `info`.

### `typescript/no-noemit-script`

Se houver TypeScript, mas não houver script `typecheck`.

Severidade: `medium`.

Recomendação:

```json
{
  "scripts": {
    "typecheck": "tsc --noEmit"
  }
}
```

### `typescript/path-alias-without-base-url`

Se `compilerOptions.paths` existir sem `compilerOptions.baseUrl`.

Severidade: `medium`.

---

# 14.5 Env scanner

## Objetivo

Detectar uso básico de variáveis de ambiente e comparar com `.env.example`.

## Inputs

- arquivos `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`
- `.env.example`
- `.env.sample`
- `.env.template`

## Regras

### `env/used-var-missing-from-example`

Detectar padrões:

```ts
process.env.DATABASE_URL
process.env["DATABASE_URL"]
import.meta.env.VITE_API_URL
```

Se uma variável usada não aparece no arquivo de exemplo, gerar finding.

Severidade: `medium`.

### `env/client-secret-exposed`

Detectar variáveis client-side que parecem sensíveis:

```txt
VITE_*SECRET*
VITE_*TOKEN*
VITE_*PRIVATE*
VITE_*KEY*
```

Severidade: `high`.

### `env/dotenv-committed`

Se encontrar arquivos `.env` reais versionáveis no working tree:

```txt
.env
.env.local
.env.production
.env.development
```

Severidade: `high`.

Exceções permitidas:

```txt
.env.example
.env.sample
.env.template
```

---

# 14.6 GitHub Actions scanner

## Objetivo

Validar padrões básicos de CI em `.github/workflows`.

## Inputs

- `.github/workflows/*.yml`
- `.github/workflows/*.yaml`

## Regras

### `ci/no-github-actions`

Se nenhum workflow for encontrado.

Severidade: `medium`.

### `ci/missing-timeout-minutes`

Se job não define `timeout-minutes`.

Severidade: `low`.

### `ci/permissions-too-broad`

Se workflow usa:

```yaml
permissions: write-all
```

Ou permissões amplas equivalentes.

Severidade: `high`.

### `ci/uses-npm-install`

Se workflow usa:

```bash
npm install
```

Recomendar:

```bash
npm ci
```

Severidade: `medium`.

### `ci/missing-install-cache`

Se workflow usa setup-node sem cache e detecta npm/pnpm/yarn.

Severidade: `low`.

### `ci/action-not-pinned`

No MVP 1, detectar actions com versão flutuante:

```yaml
uses: actions/checkout@main
uses: owner/action@master
```

Severidade: `medium`.

Não exigir pin por SHA no MVP 1; apenas alertar branches flutuantes.

---

# 14.7 Framework hint scanner

## Objetivo

Gerar recomendações específicas para stacks detectadas, sem análise profunda.

## React

### `react/missing-react-hooks-eslint`

Se React for detectado e não houver sinal de `eslint-plugin-react-hooks`.

Severidade: `low`.

## Vite

### `vite/env-prefix-warning`

Se detectar variáveis `VITE_` suspeitas de segredo.

Pode reutilizar finding do env scanner.

## NestJS

### `nestjs/missing-nest-cli-config`

Se `@nestjs/core` existir, mas `nest-cli.json` não existir.

Severidade: `info`.

### `nestjs/missing-validation-lib`

Se NestJS for detectado e não houver `class-validator` ou `class-transformer`.

Severidade: `low`.

## Cloudflare Workers

### `workers/missing-wrangler-config`

Se detectar Workers por dependências, mas não houver `wrangler.toml`, `wrangler.json` ou `wrangler.jsonc`.

Severidade: `high`.

### `workers/missing-workers-types`

Se Cloudflare Workers for detectado e `@cloudflare/workers-types` não existir.

Severidade: `low`.

---

## 15. Scoring

## 15.1 Escala

Cada relatório deve produzir score de `0` a `100`.

```txt
100 = excelente
80-99 = saudável
60-79 = atenção
40-59 = problemático
0-39 = crítico
```

## 15.2 Penalidades padrão

| Severidade | Penalidade |
|---|---:|
| critical | 25 |
| high | 10 |
| medium | 4 |
| low | 1 |
| info | 0 |

## 15.3 Normalização

Score geral:

```txt
overall = max(0, 100 - totalPenaltyNormalized)
```

Para o MVP 1, usar penalidade direta com teto mínimo 0.

Para projetos grandes, normalização avançada fica fora do MVP 1.

## 15.4 Scores por categoria

Categorias mínimas:

```txt
compliance
dependencies
typescript
environment
ci
framework
```

Cada categoria começa em 100 e perde pontos pelos findings relacionados.

---

## 16. Output no terminal

Formato padrão:

```txt
forge-doctor v0.1.2

Repository: noagi/forge-api
Stack: TypeScript, NestJS, Cloudflare Workers
Package manager: pnpm

Health Score: 78/100

Findings by severity:
  Critical: 0
  High:     2
  Medium:   5
  Low:      4
  Info:     3

High priority:
  [HIGH] package/multiple-lockfiles
    Multiple lockfiles detected: pnpm-lock.yaml, package-lock.json

  [HIGH] env/client-secret-exposed
    VITE_API_SECRET appears to expose a sensitive value to the client bundle.

Scanners:
  ✓ compliance       42ms
  ✓ package          18ms
  ✓ typescript       21ms
  ✓ environment      133ms
  ✓ github-actions   36ms

Run with --json for machine-readable output.
```

---

## 17. JSON output

Comando:

```bash
forge-doctor scan --json
```

Exemplo reduzido:

```json
{
  "schemaVersion": "forge.doctor.report.v1",
  "doctorVersion": "0.1.2",
  "generatedAt": "2026-05-12T12:00:00.000Z",
  "repository": {
    "root": "/repo",
    "git": {
      "provider": "github",
      "owner": "noagi",
      "repo": "forge-api",
      "branch": "main",
      "sha": "abc123"
    }
  },
  "stack": {
    "packageManager": "pnpm",
    "monorepo": false,
    "frameworks": ["nestjs", "cloudflare-workers"],
    "languages": ["typescript"],
    "tools": ["github-actions"],
    "packageJsonPaths": ["package.json"],
    "lockfiles": ["pnpm-lock.yaml"],
    "configFiles": ["tsconfig.json", "wrangler.toml"]
  },
  "summary": {
    "totalFindings": 1,
    "bySeverity": {
      "high": 1
    },
    "byCategory": {
      "environment": 1
    },
    "passedScanners": 5,
    "failedScanners": 0,
    "skippedScanners": 0
  },
  "scores": {
    "overall": 90,
    "categories": {
      "environment": 90
    }
  },
  "findings": [
    {
      "id": "env-client-secret-exposed-src-main-ts-12",
      "ruleId": "env/client-secret-exposed",
      "scanner": "environment",
      "category": "environment",
      "severity": "high",
      "confidence": "medium",
      "title": "Potential client-side secret exposure",
      "description": "VITE_API_SECRET appears to expose a sensitive value to the client bundle.",
      "file": "src/main.ts",
      "startLine": 12,
      "recommendation": "Do not expose secrets through VITE_ variables. Move the secret to a server-side environment variable.",
      "fix": {
        "kind": "manual",
        "instructions": "Rename the variable and access it only from server-side code.",
        "risk": "medium"
      }
    }
  ],
  "scanners": []
}
```

---

## 18. Upload para Forge API

## 18.1 Comando

```bash
forge-doctor scan --send
```

## 18.2 Endpoint sugerido

```http
POST /v1/doctor/scans
```

## 18.3 Headers

```http
Authorization: Bearer <FORGE_TOKEN>
Content-Type: application/json
User-Agent: forge-doctor/<version>
```

## 18.4 Payload

O payload deve ser o `ScanReport` completo.

## 18.5 Resposta esperada

```json
{
  "scanId": "scan_123",
  "repositoryId": "repo_123",
  "receivedAt": "2026-05-12T12:00:00.000Z",
  "dashboardUrl": "https://forge.noagi.cloud/repositories/repo_123/scans/scan_123"
}
```

## 18.6 Comportamento de falha

Se upload falhar:

- com `--send`: mostrar erro e sair com código `4`;
- sem `--send`: nunca tentar upload;
- com `--offline`: nunca tentar upload, mesmo se config habilitar.

## 18.7 Segurança

O CLI não deve enviar:

- conteúdo completo de arquivos;
- valores de env vars;
- secrets detectados;
- tokens;
- chaves privadas;
- arquivos `.env`.

O CLI pode enviar:

- nomes de variáveis;
- caminhos de arquivos;
- linhas;
- hashes;
- metadados técnicos;
- mensagens de findings.

---

## 19. Performance

## 19.1 Requisitos

Em um repositório pequeno/médio:

```txt
quick scan < 3s
standard/deep fora do MVP 1
```

Em repositório grande:

```txt
quick scan < 10s
```

## 19.2 Estratégia

### Varredura única

O CLI deve listar arquivos uma única vez e compartilhar o índice entre scanners.

Ignorar por padrão:

```txt
**/.git/**
**/node_modules/**
**/dist/**
**/build/**
**/.next/**
**/.turbo/**
**/coverage/**
**/.wrangler/**
**/.cache/**
**/.test-tmp/**
```

### Índice de arquivos

```ts
export type FileIndex = {
  root: string
  files: IndexedFile[]
  byPath: Map<string, IndexedFile>
  packageJsons: string[]
  tsconfigs: string[]
  envExamples: string[]
  workflows: string[]
}
```

### Sem typechecker no MVP 1

O MVP 1 não deve criar `ts.Program` nem rodar typechecker. O TypeScript scanner deve ler apenas JSON de config.

### Regex controlada

O Env scanner pode usar regex simples sobre arquivos fonte, mas deve:

- ignorar arquivos maiores que limite configurável;
- ignorar arquivos gerados;
- limitar extensões analisadas;
- não ler binários.

### Limite de tamanho

Default:

```yaml
scan:
  maxFileSizeKb: 512
```

### Cache

Cache local é desejável, mas opcional no MVP 1.

Se implementado:

```txt
.forge/cache/doctor-index.json
```

O cache nunca deve ser necessário para funcionamento correto.

---

## 20. Segurança e privacidade

## 20.1 Princípios

1. Não coletar conteúdo completo de código no MVP 1.
2. Não enviar secrets.
3. Não enviar `.env`.
4. Não executar código do repositório.
5. Não instalar dependências automaticamente.
6. Não executar scripts do package.json.
7. Não modificar arquivos durante `scan`.
8. Upload só acontece com `--send` ou config explícita.

## 20.2 Redaction

Qualquer valor suspeito deve ser mascarado:

```txt
sk_live_********************************abcd
```

No MVP 1, preferir não capturar valor algum.

## 20.3 Dry-run por padrão

O CLI apenas observa e reporta. Não corrige.

---

## 21. GitHub Actions integration

Exemplo recomendado:

```yaml
name: Forge Doctor

on:
  pull_request:
  push:
    branches:
      - main

jobs:
  forge-doctor:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: read

    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm dlx forge-doctor scan --send
        env:
          FORGE_API_URL: https://api.forge.noagi.cloud
          FORGE_TOKEN: ${{ secrets.FORGE_TOKEN }}
```

Para uso OSS sem Forge:

```yaml
- run: pnpm dlx forge-doctor scan --fail-on high
```

---

## 22. Regras de severidade

## 22.1 Critical

Reservado para versões futuras ou problemas extremamente graves.

No MVP 1, evitar `critical` por padrão.

## 22.2 High

Problema com risco real de quebrar build, vazar segredo ou comprometer CI.

Exemplos:

- `.env` commitado.
- múltiplos lockfiles.
- package manager inconsistente.
- permissões amplas no GitHub Actions.
- env client-side suspeita de segredo.

## 22.3 Medium

Problema que reduz confiabilidade, manutenibilidade ou compliance.

Exemplos:

- sem script `typecheck`;
- sem script `test`;
- `strict` desativado;
- variável usada ausente de `.env.example`.

## 22.4 Low

Melhoria recomendada.

Exemplos:

- job sem timeout;
- ausência de `engines.node`;
- falta de cache no CI.

## 22.5 Info

Informação útil, não necessariamente problema.

Exemplos:

- script `postinstall` encontrado;
- `.forge/doctor.yml` ausente;
- NestJS sem `nest-cli.json`.

---

## 23. Quality gates

Config:

```yaml
thresholds:
  failOn: high
```

CLI override:

```bash
forge-doctor scan --fail-on medium
```

Comportamento:

- Se existir qualquer finding com severidade igual ou superior ao threshold, exit code `1`.
- Se threshold for omitido, não falhar por findings.

Ordem de severidade:

```txt
critical > high > medium > low > info
```

---

## 24. Testes do próprio forge-doctor

## 24.1 Unit tests

Cobrir:

- config loader;
- parsing de package manager;
- stack detector;
- cada scanner isolado;
- score engine;
- exit code resolver;
- redaction.

## 24.2 Fixture tests

Criar fixtures:

```txt
fixtures/
├─ react-vite-good
├─ react-vite-bad
├─ nestjs-good
├─ nestjs-bad
├─ workers-good
├─ workers-bad
├─ multiple-lockfiles
└─ missing-env-example
```

Cada fixture deve ter snapshot JSON esperado.

## 24.3 CLI tests

Validar:

```bash
forge-doctor scan fixtures/react-vite-good
forge-doctor scan fixtures/react-vite-bad --json
forge-doctor init --yes
```

---

## 25. Critérios de aceite do MVP 1

O MVP 1 é considerado pronto quando:

1. `npx forge-doctor scan` funciona em um repo JS/TS.
2. O CLI detecta package manager corretamente.
3. O CLI detecta React, Vite, NestJS e Cloudflare Workers por heurísticas básicas.
4. O CLI identifica arquivos obrigatórios ausentes.
5. O CLI identifica scripts obrigatórios ausentes.
6. O CLI identifica múltiplos lockfiles.
7. O CLI identifica `tsconfig.json` ausente em projeto TypeScript.
8. O CLI identifica `strict` desativado.
9. O CLI identifica env vars usadas e ausentes de `.env.example`.
10. O CLI identifica `.env` commitado.
11. O CLI identifica ausência de GitHub Actions.
12. O CLI identifica permissões amplas em workflows.
13. O CLI gera output terminal legível.
14. O CLI gera JSON válido conforme `forge.doctor.report.v1`.
15. O CLI salva output em arquivo com `--output`.
16. O CLI envia payload para Forge API com `--send`.
17. O CLI respeita `--offline`.
18. O CLI respeita `--fail-on`.
19. O CLI não executa código do repositório.
20. O CLI não envia valores de secrets.

---

## 26. Roadmap pós-MVP 1

## MVP 2 — Segurança e arquitetura

- Adapter Gitleaks.
- Adapter OSV Scanner.
- Adapter Semgrep.
- Adapter dependency-cruiser.
- Output SARIF.
- Mais regras React/Nest/Vite/Workers.
- Dependency graph básico.
- Scan incremental.

## MVP 3 — Agents e fixes

- `fixPlan` estruturado.
- Geração de tasks para agents.
- Fixes automáticos seguros.
- Codemods.
- PR comments.
- Grouping de findings.
- Upload streaming JSONL.

## MVP 4 — Dashboard avançado

- Histórico de score.
- Tendências por categoria.
- Comparação entre repos.
- Policy packs por organização.
- Quality gates remotos.
- Integração com issues.
- Schedules gerenciados pelo Forge.

---

## 27. Nomes internos sugeridos

Package npm:

```txt
forge-doctor
```

Binário:

```txt
forge-doctor
```

Schema:

```txt
forge.doctor.report.v1
```

Config:

```txt
.forge/doctor.yml
```

Cache:

```txt
.forge/cache
```

---

## 28. Filosofia de produto

O `forge-doctor` não deve ser apenas mais um linter.

Ele deve ser:

```txt
scanner runtime
+ policy engine
+ normalizador de findings
+ health score
+ ponte para dashboard
+ fonte de tasks para agents
```

O valor não está apenas em dizer que algo está errado. O valor está em gerar um sinal confiável, auditável e acionável:

```txt
Problema encontrado.
Impacto explicado.
Evidência coletada.
Risco classificado.
Fix sugerido.
Agent consegue agir.
Pipeline consegue validar.
Dashboard consegue acompanhar.
```

---

## 29. Primeira implementação sugerida

Sequência prática:

1. Criar pacote CLI com `commander` ou `cac`.
2. Criar schema de config com `zod`.
3. Implementar file indexer com `fast-glob`.
4. Implementar stack detector.
5. Implementar finding model.
6. Implementar compliance scanner.
7. Implementar package scanner.
8. Implementar TypeScript scanner.
9. Implementar env scanner.
10. Implementar GitHub Actions scanner.
11. Implementar terminal reporter.
12. Implementar JSON reporter.
13. Implementar score engine.
14. Implementar uploader.
15. Criar fixtures de teste.
16. Publicar versão `0.1.2`.

---

## 30. Exemplo de finding agent-ready

```json
{
  "id": "env-used-var-missing-from-example-src-config-ts-8",
  "ruleId": "env/used-var-missing-from-example",
  "scanner": "environment",
  "category": "environment",
  "severity": "medium",
  "confidence": "high",
  "title": "Environment variable missing from example file",
  "description": "DATABASE_URL is used in src/config.ts but is not documented in .env.example.",
  "file": "src/config.ts",
  "startLine": 8,
  "evidence": {
    "variable": "DATABASE_URL",
    "exampleFilesChecked": [".env.example"]
  },
  "recommendation": "Add DATABASE_URL to .env.example with a safe placeholder value.",
  "fix": {
    "kind": "agent",
    "instructions": "Update .env.example and add DATABASE_URL with a non-secret placeholder. Do not infer or expose real values.",
    "risk": "low"
  }
}
```

---

## 31. Definição de pronto

O `forge-doctor` MVP 1 deve ser considerado pronto para dogfooding quando ele conseguir rodar nos próprios repositórios do Forge e responder:

1. Qual stack este repo usa?
2. O repo tem estrutura mínima saudável?
3. O package manager está consistente?
4. O TypeScript está configurado minimamente bem?
5. As env vars usadas estão documentadas?
6. Existe risco óbvio de env/secrets expostos?
7. O CI tem problemas básicos?
8. O resultado pode ser exibido no dashboard?
9. O resultado pode virar task para agent?
10. O scan é seguro para rodar em CI?
