#!/usr/bin/env bash
# Resolve a read-capable npm token for private @jetta installs.
# Prefer NPM_READ_TOKEN (granular packages:read GAT). Do not use bypass2FA
# publish tokens for CI install — npm is deprecating that path.
# Fallback: NPM_TOKEN, then AWS Secrets Manager (OIDC deploy role).
set -euo pipefail

if [[ -n "${NPM_READ_TOKEN:-}" ]]; then
    printf '%s' "${NPM_READ_TOKEN}"
    exit 0
fi

if [[ -n "${NPM_TOKEN:-}" ]]; then
    printf '%s' "${NPM_TOKEN}"
    exit 0
fi

secret_id="${AWS_SECRET_NPM_READ_TOKEN:-simplified-transport-selector/npm-read-token}"
region="${AWS_DEFAULT_REGION:-us-east-1}"

if ! command -v aws >/dev/null 2>&1; then
    echo "ci_resolve_npm_token: set NPM_READ_TOKEN (or NPM_TOKEN), or install aws CLI for Secrets Manager" >&2
    exit 1
fi

token="$(
    aws secretsmanager get-secret-value \
        --secret-id "${secret_id}" \
        --region "${region}" \
        --query SecretString \
        --output text 2>/dev/null || true
)"

if [[ -z "${token}" || "${token}" == "None" ]]; then
    echo "ci_resolve_npm_token: missing NPM_READ_TOKEN/NPM_TOKEN and secret ${secret_id}" >&2
    exit 1
fi

printf '%s' "${token}"
