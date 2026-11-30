import { defineConfig } from "vite-plus";

const script = {
  root: "src",
  format: "iife",
  platform: "browser",
  target: "chrome120",
  minify: true,
  hash: false,
  dts: false,
  // The HTML pages load `main.js` and the popup injects `content.js`, but
  // tsdown always names IIFE output `[name].iife.js`.
  outputOptions: { entryFileNames: "[name].js" },
} as const;

const staticFiles = [
  {
    from: "src/**/*.{html,json,png,css}",
    to: "dist",
    flatten: false,
  },
];

export default defineConfig({
  // Chrome loads each script as a classic script (executeScript or a plain
  // <script> tag), so each entry is bundled with its imports into its own IIFE
  // (Rolldown can't emit IIFE for several entries in one build).
  pack: [
    // `deps.onlyBundle` fails the build if any other package gets bundled:
    // the content script bundles none, the pages only Preact.
    { ...script, entry: "src/content.ts", copy: staticFiles, deps: { onlyBundle: [] } },
    { ...script, entry: "src/popup/main.tsx", deps: { onlyBundle: "preact" } },
    { ...script, entry: "src/options/main.tsx", deps: { onlyBundle: "preact" } },
  ],
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    ignorePatterns: ["dist"],
  },
  lint: {
    plugins: ["typescript", "unicorn", "oxc"],
    categories: {
      correctness: "error",
    },
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    env: {
      builtin: true,
    },
    ignorePatterns: ["dist"],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    jsPlugins: [
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
    ],
  },
});
