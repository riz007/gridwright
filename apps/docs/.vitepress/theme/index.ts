import type { Theme } from "vitepress";
import DefaultTheme from "vitepress/theme";
import GridDemo from "./GridDemo.vue";
import "./custom.css";

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component("GridDemo", GridDemo);
  },
} satisfies Theme;
