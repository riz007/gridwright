import { readFileSync } from "node:fs";
import { defineConfig } from "vitepress";

const { version } = JSON.parse(
  readFileSync(
    new URL("../../../packages/react/package.json", import.meta.url),
    "utf8",
  ),
) as { version: string };

const repo = "https://github.com/riz007/gridwright";

export default defineConfig({
  title: "gridwright",
  description:
    "A headless, virtualized data grid for React where accessibility is a requirement, not a feature flag.",
  // GitHub Pages serves project sites from /<repo>/; set DOCS_BASE there.
  base: process.env.DOCS_BASE ?? "/",
  cleanUrls: true,
  lastUpdated: true,

  head: [
    [
      "link",
      { rel: "icon", href: `${process.env.DOCS_BASE ?? "/"}favicon.svg` },
    ],
  ],

  themeConfig: {
    logo: "/favicon.svg",
    nav: [
      { text: "Guide", link: "/guide/introduction", activeMatch: "/guide/" },
      { text: "API", link: "/api/react", activeMatch: "/api/" },
      { text: "Benchmarks", link: "/benchmarks" },
      {
        text: version,
        items: [
          {
            text: "npm: @gridwright-js/react",
            link: "https://www.npmjs.com/package/@gridwright-js/react",
          },
          {
            text: "npm: @gridwright-js/core",
            link: "https://www.npmjs.com/package/@gridwright-js/core",
          },
        ],
      },
    ],

    sidebar: {
      "/guide/": [
        {
          text: "Start here",
          items: [
            { text: "Introduction", link: "/guide/introduction" },
            { text: "Getting started", link: "/guide/getting-started" },
          ],
        },
        {
          text: "Guides",
          items: [
            { text: "Columns", link: "/guide/columns" },
            {
              text: "Sorting and filtering",
              link: "/guide/sorting-and-filtering",
            },
            { text: "Editing", link: "/guide/editing" },
            {
              text: "Rows of different heights",
              link: "/guide/variable-row-heights",
            },
            { text: "Keyboard", link: "/guide/keyboard" },
            {
              text: "Selection and clipboard",
              link: "/guide/selection-and-clipboard",
            },
            { text: "Server rendering", link: "/guide/ssr" },
            { text: "Announcements", link: "/guide/announcements" },
            { text: "Accessibility", link: "/guide/accessibility" },
            {
              text: "Migrating from TanStack Table",
              link: "/guide/migrating-from-tanstack",
            },
          ],
        },
      ],
      "/api/": [
        {
          text: "API reference",
          items: [
            { text: "@gridwright-js/react", link: "/api/react" },
            { text: "@gridwright-js/core", link: "/api/core" },
          ],
        },
      ],
    },

    socialLinks: [{ icon: "github", link: repo }],
    editLink: {
      pattern: `${repo}/edit/main/apps/docs/:path`,
      text: "Edit this page on GitHub",
    },
    search: { provider: "local" },
    footer: {
      message: "Released under the MIT License.",
    },
  },

  vite: {
    // Resolve the workspace packages to their TypeScript source, like the
    // playground does, so the live demos always run the code in this repo.
    resolve: { conditions: ["@gridwright-js/source"] },
    esbuild: { jsx: "automatic" },
    ssr: { noExternal: ["@gridwright-js/core", "@gridwright-js/react"] },
  },
});
