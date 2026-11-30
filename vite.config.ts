import { defineConfig } from "vite-plus";

const script = {
  root: "src",
  format: "iife",
  platform: "browser",
  target: "chrome120",
  minify: true,
  hash: false,
  dts: false,
  // tsconfig.json keeps `jsx: preserve` + `jsxImportSource: preact` for JSX
  // types only. At runtime the options page gets `h` from the window.htmPreact
  // global (preact.min.js), so compile JSX to classic h() calls instead.
  tsconfig: false,
  inputOptions: {
    transform: {
      jsx: { runtime: "classic", pragma: "h", pragmaFrag: "Fragment" },
    },
  },
  // manifest.json and the HTML pages reference plain `main.js` files, but
  // tsdown always names IIFE output `[name].iife.js`.
  outputOptions: { entryFileNames: "[name].js" },
} as const;

const staticFiles = [
  {
    from: ["src/**/*.{html,json,png}", "src/**/*.min.js"],
    to: "dist",
    flatten: false,
  },
];

export default defineConfig({
  // Each script is loaded by Chrome as a classic script (executeScript or a
  // plain <script> tag) and has no runtime imports, so each entry is built on
  // its own as an IIFE (Rolldown can't emit IIFE for several entries at once).
  pack: [
    { ...script, entry: "src/main.ts", copy: staticFiles },
    { ...script, entry: "src/popup/main.ts" },
    { ...script, entry: "src/options/main.tsx" },
  ],
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    ignorePatterns: ["src/**/*.min.js", "dist"],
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
    ignorePatterns: ["src/**/*.min.js", "dist"],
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
