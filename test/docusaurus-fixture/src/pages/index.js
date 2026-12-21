import React from "react";
import Layout from "@theme/Layout";
import { Masthead } from "subzerodev-platform-ui-masthead/react";
import "../order.js";
export default function Home() {
  return <Layout><Masthead brand={{ text: "B", href: "/" }} ecosystem={[{ href: "https://a.example/", label: "A" }]} /></Layout>;
}
