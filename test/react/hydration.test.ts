// @vitest-environment jsdom
import * as React from "react";
import { createElement, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Masthead } from "../../src/react/index.js";
import { markCurrent } from "../helpers.js";

// `React.act` arrived in 18.3 and 19; 18.2 has it in react-dom/test-utils.
const act: (fn: () => unknown) => Promise<void> =
  (React as unknown as { act?: typeof act }).act ?? (await import("react-dom/test-utils" as string)).act;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Toggle({ id }: { id: string }) {
  const [on, set] = useState(false);
  return createElement("button", { id, "data-on": String(on), onClick: () => set(true) }, id);
}
const tree = () =>
  createElement(Masthead, {
    brand: { text: "Journal", href: "/" },
    ecosystem: markCurrent("Journal"), // S7.2: the Journal fixture
    aside: createElement(Toggle, { id: "reading-controls" }),
    nav: createElement(Toggle, { id: "navbar-toggle" }),
  });

describe("S5.4 slots after hydration", () => {
  let errors: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    errors = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => errors.mockRestore());

  it("hydrates a server render with interactive slots and no hydration warning", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(tree() as never);
    const before = container.innerHTML;

    let root!: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(container, tree() as never);
    });
    expect(container.innerHTML).toBe(before);

    for (const id of ["reading-controls", "navbar-toggle"]) {
      const button = container.querySelector<HTMLButtonElement>(`#${id}`)!;
      expect(button.dataset["on"]).toBe("false");
      await act(async () => button.click());
      expect(container.querySelector<HTMLButtonElement>(`#${id}`)!.dataset["on"]).toBe("true");
    }
    expect(errors).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });
});
