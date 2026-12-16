import {createRoot} from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import App from "./App";
createRoot(document.getElementById("root")!).render(<App/>);
if (!Capacitor.isNativePlatform() && "serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("/historias-recomecos/sw.js").catch(() => {}));
