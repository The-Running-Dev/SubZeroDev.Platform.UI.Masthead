// Copied to src/pages/index.js by the test with the import lines for one build.
// __IMPORTS__
import React from "react";
import { Masthead } from "subzerodev-platform-ui-masthead/react";

const content = {
  brand: { text: "Fixture", href: "/" },
  ecosystem: [
    { href: "https://one.example/", label: "One" },
    { href: "https://two.example/", label: "Two", current: true },
  ],
};

export default function Home() {
  return (
    <main>
      <div id="plain"><Masthead {...content} /></div>
      <div id="element" className="consumer-element"><Masthead {...content} /></div>
      <div id="ancestor" className="consumer-ancestor"><Masthead {...content} /></div>
    </main>
  );
}
