# readyrepo: turn repository reviews into a plan

## intro {hold=0.7}

{readyrepo|ready repo} is an open-source command-line tool for reviewing how prepared your Git repositories are for AI-assisted development. [#outputs] It gives you findings with evidence, a proposed work plan, and drafts for repository guidance.

## value {hold=0.6}

Use it before an AI rollout or a client handoff to decide where to focus. [#tour] We'll cover installation, then scan, explain, plan, agents, and docs.

## install {hold=0.6}

Install globally with npm, or use npx without a global installation. [#help] Open help to see the available commands.

## scan {hold=0.6}

Scan reviews repository guidance, project commands, test configuration, and CI setup. [#report] Open the summary and source evidence. [#local] The scan runs locally without executing your application or calling an AI provider.

## multi {hold=0.6}

Pass several repository paths for a combined review and individual reports. [#targets] A targets file makes the same team or client review repeatable.

## explain {hold=0.6}

Explain shows the observation, assessment, evidence, and suggested action for a saved finding. [#detail] Understand the context before deciding what needs to change.

## plan {hold=0.6}

Plan turns findings into engineering tasks with concrete steps, acceptance criteria, effort estimates, and prerequisites. [#prompt] Coding agent delivery writes a prompt for your existing agent. [#one] Generate a separate plan for each repository.

## plan_api {hold=0.6}

For direct API generation, configure a provider key, choose a model, and authorize sending. [#generated] You get the finished plan and a generation record. [#review] Review before implementing.

## agents {hold=0.6}

Agents drafts documented commands and boundaries into repository instruction files. [#local] Local generation needs no provider key.

## docs {hold=0.6}

Docs prepares onboarding and architecture drafts with reading paths, source references, and a local map. [#docs] Choose coding agent or API delivery.

## finish {hold=1}

Try {readyrepo|ready repo} on one repository. [#try] Turn your next review into a plan your team can discuss, and guidance your coding agents can use.
