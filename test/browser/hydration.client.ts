// Bundled by hydration.test.ts and run in Chromium.
import { version } from "react";
import { hydrateRoot } from "react-dom/client";
import { tree } from "./hydration.fixture.js";

const container = document.getElementById("root")!;
hydrateRoot(container, tree(), {
  onRecoverableError: (error) => console.error(error),
});
// A passive effect would need a component of its own; a macrotask after hydration is enough for the
// test, which then waits on each button's state.
setTimeout(() => container.setAttribute("data-react", version));
