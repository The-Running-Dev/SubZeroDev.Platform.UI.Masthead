// Copied to src/pages/audit.js by the test. One masthead and one page heading, as a site would ship, for S8.8.
import React from "react";
import { Masthead } from "subzerodev-platform-ui-masthead/react";

const content = {
  brand: { text: "Fixture", href: "/" },
  localNav: [
    { href: "/one/", label: "One", current: true },
    { href: "/two/", label: "Two" },
  ],
  ecosystem: [
    { href: "https://one.example/", label: "SubZeroDev.com" },
    { href: "https://two.example/", label: "Journal", current: true },
  ],
};

export default function Audit() {
  return (
    <>
      <Masthead {...content} />
      <main>
        <h1 className="mh-page-heading">Audit fixture</h1>
      </main>
    </>
  );
}
