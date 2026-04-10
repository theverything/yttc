import { defineBuildConfig } from "unbuild";

export default defineBuildConfig({
  entries: [
    {
      builder: "mkdist",
      input: "./src",
      format: "cjs",
      esbuild: {
        minify: true,
        jsx: "transform",
        jsxFactory: "h",
        jsxFragment: "Fragment",
      },
    },
  ],
});
