#!/bin/bash

# Test script for AI changes API
# Usage: ./test-api.sh <repo-url> <github-token> <prompt>

REPO_URL="${1:-https://github.com/user/repo.git}"
GITHUB_TOKEN="${2:-ghp_test}"
PROMPT="${3:-Add a README.md file}"

curl -X POST http://localhost:3000/api/ai-changes \
  -H "Content-Type: application/json" \
  -d "{
    \"repositoryUrl\": \"$REPO_URL\",
    \"githubToken\": \"$GITHUB_TOKEN\",
    \"prompt\": \"$PROMPT\",
    \"baseBranch\": \"main\",
    \"branchName\": \"ai-changes\",
    \"agent\": \"opencode\",
    \"prConfig\": {
      \"title\": \"AI: $PROMPT\",
      \"description\": \"Automated changes by AI\"
    }
  }" | jq .
