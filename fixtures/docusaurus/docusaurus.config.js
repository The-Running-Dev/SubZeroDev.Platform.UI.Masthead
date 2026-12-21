// @ts-check
/** @type {import('@docusaurus/types').Config} */
export default {
  title: "Masthead fixture",
  url: "https://masthead.invalid",
  baseUrl: "/",
  onBrokenLinks: "ignore",
  presets: [
    [
      "classic",
      {
        docs: false,
        blog: false,
        pages: {},
        theme: { customCss: "./src/css/custom.css" },
      },
    ],
  ],
  themeConfig: {
    colorMode: { defaultMode: "dark", disableSwitch: true, respectPrefersColorScheme: false },
  },
};
