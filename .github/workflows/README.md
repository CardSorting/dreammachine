# GitHub Actions Workflows

This directory contains GitHub Actions workflows for automated deployment to Fly.io.

## Workflows

- **deploy.yml** - Deploys to production on push to `main` branch
- **deploy-staging.yml** - Deploys to staging on push to `develop` or `staging` branches

## Linter Warnings

The following linter warnings are **expected and can be ignored**:

### 1. "Unable to resolve action" errors
- **Why**: The linter cannot verify GitHub Actions without internet access
- **Status**: False positive - actions resolve correctly at runtime in GitHub Actions
- **Actions affected**: 
  - `actions/checkout@v4` - Valid and working
  - `superfly/flyctl-actions/setup-flyctl@master` - Valid and working

### 2. "Context access might be invalid" warnings
- **Why**: The linter cannot verify that secrets exist in the GitHub repository
- **Status**: Expected warning - secrets must be configured in GitHub repository settings
- **Action required**: Add the required secrets to your GitHub repository (see `GITHUB_ACTIONS_SETUP.md`)

## Required Secrets

See `GITHUB_ACTIONS_SETUP.md` for a complete list of required secrets and setup instructions.

## Verification

These workflows are syntactically correct and will work properly when:
1. Secrets are configured in the GitHub repository
2. The workflows run in GitHub Actions (not in local linting)

To verify the workflows work correctly:
1. Push to the appropriate branch (main, develop, or staging)
2. Check the Actions tab in GitHub to see the workflow run
3. Verify the deployment completes successfully

