function base(s, step, title) {
  s.camera([]);
  s.text("readyrepo", {
    x: 134,
    y: 82,
    align: "left",
    size: 38,
    font: "body",
    weight: 600,
    color: "accent",
    at: -1,
  });
  s.text(`${step} / 11`, {
    x: s.W - 134,
    y: 82,
    align: "right",
    size: 38,
    font: "mono",
    color: "muted",
    at: -1,
  });
  s.title(title, { y: 215, size: 64, maxWidth: s.W - 240, at: -1 });
}
function terminal(
  s,
  lines,
  title = "Installed readyrepo · illustrated, shortened output",
  options = {},
) {
  s.terminal(lines, {
    x: 960,
    y: 505,
    w: 1560,
    size: 36,
    rows: 4,
    cps: 90,
    title,
    at: 0.3,
    ...options,
  });
}
function note(s, text, at, options = {}) {
  s.text(text, {
    y: 835,
    size: 38,
    maxWidth: 1660,
    color: "muted",
    at,
    ...options,
  });
}
function tag(s, text, at, options = {}) {
  s.text(text, {
    y: 300,
    size: 36,
    maxWidth: 1660,
    color: "accent",
    at,
    ...options,
  });
}
export default {
  intro(s) {
    base(s, "01", "Turn repository reviews into a plan.");
    tag(s, "Open-source CLI for AI coding readiness", "reviewing", {
      out: "#outputs",
      exit: "none",
    });
    tag(s, "Evidence → proposed work → repository guidance", "#outputs");
    s.box("Git repositories", {
      id: "repos",
      x: 420,
      y: 510,
      w: 420,
      h: 160,
      size: 44,
      icon: "folder",
      at: 0.6,
    });
    s.box("Findings + evidence", {
      id: "evidence",
      x: 960,
      y: 510,
      w: 440,
      h: 160,
      size: 42,
      at: 1.0,
    });
    s.box("Proposed work plan", {
      id: "work",
      x: 1500,
      y: 510,
      w: 440,
      h: 160,
      size: 42,
      color: "accent",
      at: 1.4,
    });
    s.arrow("repos", "evidence", { at: 1.8, width: 3 });
    s.arrow("evidence", "work", { at: 2.2, width: 3 });
    note(s, "Review one codebase or a portfolio of repositories.", "proposed");
  },
  value(s) {
    base(s, "02", "Bring structure to your next repository review.");
    s.box("Engineering teams", {
      x: 570,
      y: 450,
      w: 660,
      h: 120,
      size: 46,
      at: 0.5,
    });
    s.box("Consultants", {
      x: 1350,
      y: 450,
      w: 660,
      h: 120,
      size: 46,
      color: "accent",
      at: 0.5,
    });
    s.text("Prepare for AI-assisted development", {
      x: 570,
      y: 610,
      size: 38,
      maxWidth: 640,
      color: "muted",
      at: "rollout",
    });
    s.text("Structure a repeatable repository review", {
      x: 1350,
      y: 610,
      size: 38,
      maxWidth: 640,
      color: "muted",
      at: "handoff",
    });
    note(s, "Install → review → prioritize → prepare", "#tour");
  },
  install(s) {
    base(s, "03", "Install, then point it at your repositories.");
    terminal(
      s,
      [
        { cmd: "npm install --global readyrepo", at: 0.3 },
        { cmd: "readyrepo --help", at: "npm" },
        { out: "Or use npx without a global installation:", at: "npx" },
        { cmd: "npx readyrepo --help", at: "#help" },
      ],
      "npm package · global installation or npx",
    );
    note(s, "Requires Node.js 20 or newer.", "commands");
  },
  scan(s) {
    base(s, "04", "scan: find repository readiness gaps.");
    tag(s, "Repository guidance + project commands", "guidance", {
      out: "#report",
      exit: "none",
    });
    tag(
      s,
      "Commands · test configuration · CI · repository guidance",
      "#report",
      { out: "#local", exit: "none" },
    );
    tag(s, "Local analysis, with no provider request", "locally");
    terminal(s, [
      { cmd: "readyrepo scan ./api --out /tmp/review", at: 0.3 },
      { out: "Reports written:", at: "#report" },
      { out: "/tmp/review/api/scan-output/summary.md", at: "#report" },
      { out: "/tmp/review/api/scan-output/findings.json", at: "#report" },
    ]);
    note(
      s,
      "Local scan. No provider request. Open the summary first.",
      "#local",
    );
  },
  multi(s) {
    base(s, "05", "scan: review several repositories.");
    tag(
      s,
      "A combined review, with individual repository reports",
      "individual",
    );
    terminal(s, [
      { cmd: "readyrepo scan ./api ./web --out /tmp/review", at: 0.3 },
      { out: "/tmp/review/summary.md", at: "combined" },
      { out: "/tmp/review/index.json", at: "combined" },
      {
        cmd: "readyrepo scan --targets targets.yaml --out /tmp/review",
        at: "#targets",
      },
    ]);
    note(
      s,
      "Combined review + a scan-output folder for each repository.",
      "#targets",
    );
  },
  explain(s) {
    base(s, "06", "explain: inspect one saved finding.");
    tag(s, "Saved report → finding ID → source evidence", 2.0, {
      out: "#detail",
      exit: "none",
    });
    tag(s, "Observation · assessment · evidence · suggested action", "#detail");
    terminal(
      s,
      [
        {
          cmd: "readyrepo explain AIR-M1 --out /tmp/review/api/scan-output",
          at: 0.3,
        },
        { out: "Observation and assessment", at: "#detail" },
        { out: "Source evidence and reproduction steps", at: "#detail" },
        { out: "Suggested remediation", at: "#detail" },
      ],
      "explain · illustrated fields; use an ID from your report",
    );
    note(s, "Reads saved findings.json. It does not rescan.", "deciding");
  },
  plan(s) {
    base(s, "07", "plan: turn findings into proposed work.");
    tag(s, "Tasks with source evidence", "tasks", {
      out: "concrete",
      exit: "none",
    });
    tag(s, "Concrete implementation steps", "concrete", {
      out: "acceptance",
      exit: "none",
    });
    tag(s, "Acceptance criteria + prerequisites", "acceptance", {
      out: "#prompt",
      exit: "none",
    });
    note(s, "AGENT_PROMPT.md → your coding agent", "#prompt", {
      out: "#one",
      exit: "none",
    });
    terminal(s, [
      { cmd: "readyrepo plan ./api --via agent --out /tmp/review", at: 0.3 },
      { out: "/tmp/review/api/work-plan/AGENT_PROMPT.md", at: "#prompt" },
      { out: "Next: give this prompt to your coding agent.", at: "#prompt" },
    ]);
    note(
      s,
      "One repository per plan. A prompt is not the finished plan.",
      "#one",
    );
  },
  plan_api(s) {
    base(s, "08", "plan: generate the finished draft.");
    tag(s, "Explicit model + provider key + send consent", "provider");
    note(s, "work-plan.md + generation record", "#generated", {
      out: "#review",
      exit: "none",
    });
    terminal(
      s,
      [
        {
          cmd: `readyrepo plan ./api --via api ${String.fromCharCode(92)}`,
          at: 0.3,
        },
        {
          out: `  --provider openai --model YOUR_MODEL_ID ${String.fromCharCode(92)}`,
          at: 1.0,
        },
        { out: "  --yes --out /tmp/review", at: 1.7 },
        { out: "api/work-plan/work-plan.md", at: "#generated" },
        { out: "api/work-plan/WORK_PLAN_GENERATED.md", at: "#generated" },
      ],
      "API route · key required · paths relative to /tmp/review",
      { rows: 5, y: 540 },
    );
    note(
      s,
      "Concrete steps, completion checks, prerequisites, and effort estimates.",
      "#review",
    );
  },
  agents(s) {
    base(s, "09", "agents: draft repository instructions.");
    tag(s, "Documented commands + project boundaries", "commands");
    terminal(
      s,
      [
        { cmd: "readyrepo agents ./api --no-llm --out /tmp/review", at: 0.3 },
        { out: "api/agents/AGENTS.md", at: "#local" },
        { out: "api/agents/CLAUDE.md", at: "#local" },
      ],
      "Local drafts · paths relative to /tmp/review",
    );
    note(
      s,
      "Review the documented commands and boundaries before adoption.",
      "#local",
    );
  },
  docs(s) {
    base(s, "10", "docs: prepare onboarding and architecture.");
    tag(s, "Reading paths + source references + a local map", "reading", {
      out: "#docs",
      exit: "none",
    });
    tag(s, "ONBOARDING.md + ARCHITECTURE.md", "#docs");
    terminal(
      s,
      [
        { cmd: "readyrepo docs ./api --via agent --out /tmp/review", at: 0.3 },
        { out: "api/docs/onboarding/AGENT_PROMPT.md", at: "#docs" },
        {
          out: "Your agent drafts ONBOARDING.md and ARCHITECTURE.md.",
          at: "#docs",
        },
      ],
      "Coding-agent route · choose --via api for direct generation",
    );
    note(s, "Reading path + source references + architecture map.", "#docs");
  },
  finish(s) {
    base(s, "11", "Make your next repository review actionable.");
    s.box("Evidence to review", {
      x: 420,
      y: 450,
      w: 440,
      h: 120,
      size: 40,
      at: 0.5,
    });
    s.box("A plan to discuss", {
      x: 960,
      y: 450,
      w: 440,
      h: 120,
      size: 40,
      color: "accent",
      at: 0.5,
    });
    s.box("Guidance to adopt", {
      x: 1500,
      y: 450,
      w: 440,
      h: 120,
      size: 40,
      at: 0.5,
    });
    s.code("readyrepo scan ./api --out /tmp/review", {
      x: 960,
      y: 700,
      w: 1560,
      size: 38,
      lang: "sh",
      title: false,
      reveal: "none",
      at: "#try",
    });
    note(s, "github.com/ccalabro/readyrepo", "coding");
  },
};
