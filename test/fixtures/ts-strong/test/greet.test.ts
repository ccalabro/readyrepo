import { expect, it } from "vitest";
import { greet } from "../src/index.js";

it("greets by name", () => expect(greet("agent")).toBe("Hello, agent"));
