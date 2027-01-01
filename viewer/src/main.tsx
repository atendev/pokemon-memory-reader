import { createRoot } from "react-dom/client";
import { App } from "./App";

// A hostile site could hide the viewer in a frame and trick the user into a click. The compiled
// server also forbids it with a header, which a run from source can't send.
if (window.top !== window.self)
  throw new Error("the viewer doesn't run inside another page");
const root = document.getElementById("root");
if (!root) throw new Error("the page has no #root element");
createRoot(root).render(<App />);
