// The Journal fixture (S7.2) with a button in `aside` and a toggle in `nav`, shared by the server render
// and the client bundle so both build the same tree.
import { createElement, useState } from "react";
import { Masthead } from "../../src/react/index.js";
import { markCurrent } from "../helpers.js";

function Toggle({ id }: { id: string }) {
  const [on, set] = useState(false);
  return createElement("button", { id, "data-on": String(on), onClick: () => set(true) }, id);
}

export const tree = () =>
  createElement(Masthead, {
    brand: { text: "Journal", href: "/" },
    ecosystem: markCurrent("Journal"),
    aside: createElement(Toggle, { id: "reading-controls" }),
    nav: createElement(Toggle, { id: "navbar-toggle" }),
  });
