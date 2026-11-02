# Before and after: agent files

This is a draft workflow for a later change to the public Express repository. No fork, branch, pull request, or after scan has been created.

## Steps Cristian follows

1. Fork `expressjs/express` to his GitHub account, then clone the fork:

   ```sh
   gh repo fork expressjs/express --clone=false
   git clone https://github.com/<github-username>/express.git
   cd express
   ```

2. Create a working branch and review the generated draft from [`examples/express/agents-draft/`](../examples/express/agents-draft/):

   ```sh
   git switch -c agent-instructions-draft
   ```

3. Edit `AGENTS.md` and `CLAUDE.md` based on repository-specific commands and conventions, then commit and push the proposed changes:

   ```sh
   git add AGENTS.md CLAUDE.md
   git commit -m "docs: add agent instructions"
   git push -u origin agent-instructions-draft
   ```

4. Re-scan the changed fork at that branch:

   ```sh
   npx readyrepo scan . --out /tmp/readyrepo-after --format json,md,verification
   ```

## What changed and why

[PLACEHOLDER: Cristian records the files he changed and why.]

## After scan

[PLACEHOLDER: Cristian records the after-scan commit, findings, and verification output.]

Adding files a scanner checks for raises its score by construction. The after scan can show that detected gaps were closed; it does not show that agents work better.
