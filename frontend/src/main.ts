import { mount } from "svelte";
import App from "./App.svelte";
import { initTheme } from "./lib/state/theme.svelte";
import "./styles/base.css";

// Apply the stored theme before the first paint (no flash of the default look).
initTheme();

const target = document.getElementById("app");
if (!target) throw new Error("#app element missing in index.html");

export default mount(App, { target });
