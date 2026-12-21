module.exports = {
  title: "Fixture", url: "http://localhost", baseUrl: "/", onBrokenLinks: "ignore",
  presets: [["classic", { docs: false, blog: false, theme: { customCss: process.env.OVERRIDE === "1" ? "./src/css/custom.css" : "./src/css/empty.css" } }]],
  themeConfig: { colorMode: { defaultMode: "dark", respectPrefersColorScheme: false } },
};
