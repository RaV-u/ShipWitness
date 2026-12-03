import { defineConfig } from "vitepress";

export default defineConfig({
  title: "ShipWitness",
  description: "AI writes. ShipWitness verifies.",
  base: "/ShipWitness/",
  head: [
    [
      "meta",
      {
        property: "og:image",
        content:
          "https://raw.githubusercontent.com/saifmodan2006/ShipWitness/main/docs/assets/social-preview.png",
      },
    ],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
  ],
  themeConfig: {
    nav: [
      { text: "Guide", link: "/getting-started" },
      { text: "Reference", link: "/configuration" },
    ],
    sidebar: [
      {
        text: "Using ShipWitness",
        items: [
          { text: "Install and verify", link: "/getting-started" },
          { text: "CLI reference", link: "/cli" },
          { text: "Configuration and frameworks", link: "/configuration" },
          { text: "Security and troubleshooting", link: "/security" },
        ],
      },
      {
        text: "Integrations",
        items: [
          { text: "MCP and agent skills", link: "/agents" },
          { text: "GitHub Actions", link: "/github-actions" },
          { text: "Check plugins", link: "/plugins" },
        ],
      },
    ],
    socialLinks: [
      { icon: "github", link: "https://github.com/saifmodan2006/ShipWitness" },
    ],
  },
});
