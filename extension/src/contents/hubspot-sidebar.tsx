// HubSpot content script — injects the Haark Signals sidebar into the
// HubSpot SPA. We watch for URL changes (HubSpot is a single-page app)
// and recompute the CRM context so the sidebar reflects the current
// company/deal as the user navigates.

import { useEffect, useState } from "react";
import type { PlasmoCSConfig, PlasmoGetStyle } from "plasmo";
import { HaarkSidebar } from "~components/HaarkSidebar";
import { extractCrmContext } from "~lib/crm-url";
import type { CrmContext } from "~lib/types";
import cssText from "data-text:~styles/globals.css";

export const config: PlasmoCSConfig = {
  matches: [
    "https://app.hubspot.com/*",
    "https://app-eu1.hubspot.com/*",
    "https://app-na1.hubspot.com/*",
    "https://app-na2.hubspot.com/*",
  ],
  run_at: "document_idle",
};

export const getStyle: PlasmoGetStyle = () => {
  const style = document.createElement("style");
  style.textContent = cssText;
  return style;
};

export default function HubspotSidebarMount() {
  const [context, setContext] = useState<CrmContext | null>(() =>
    extractCrmContext(location.href),
  );

  useEffect(() => {
    // HubSpot navigations are client-side; listen for both pushState
    // and popstate and poll lightly as a safety net.
    let last = location.href;
    const update = () => {
      if (location.href === last) return;
      last = location.href;
      setContext(extractCrmContext(location.href));
    };
    const origPush = history.pushState;
    const origReplace = history.replaceState;
    history.pushState = function (...args) {
      const r = origPush.apply(this, args);
      queueMicrotask(update);
      return r;
    };
    history.replaceState = function (...args) {
      const r = origReplace.apply(this, args);
      queueMicrotask(update);
      return r;
    };
    window.addEventListener("popstate", update);
    const interval = setInterval(update, 1500);
    return () => {
      history.pushState = origPush;
      history.replaceState = origReplace;
      window.removeEventListener("popstate", update);
      clearInterval(interval);
    };
  }, []);

  return <HaarkSidebar context={context} />;
}
