// Pipedrive content script — architecture only (see salesforce-sidebar
// for context). Will become active once the Pipedrive provider is
// implemented server-side.

import { useEffect, useState } from "react";
import type { PlasmoCSConfig, PlasmoGetStyle } from "plasmo";
import { HaarkSidebar } from "~components/HaarkSidebar";
import { extractCrmContext } from "~lib/crm-url";
import type { CrmContext } from "~lib/types";
import cssText from "data-text:~styles/globals.css";

export const config: PlasmoCSConfig = {
  matches: ["https://app.pipedrive.com/*"],
  run_at: "document_idle",
};

export const getStyle: PlasmoGetStyle = () => {
  const style = document.createElement("style");
  style.textContent = cssText;
  return style;
};

export default function PipedriveSidebarMount() {
  const [context, setContext] = useState<CrmContext | null>(() =>
    extractCrmContext(location.href),
  );
  useEffect(() => {
    const id = setInterval(() => {
      setContext(extractCrmContext(location.href));
    }, 1500);
    return () => clearInterval(id);
  }, []);
  return <HaarkSidebar context={context} />;
}
