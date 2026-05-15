// Salesforce content script — architecture only. Mounts the same
// sidebar component but the backend currently rejects Salesforce
// detection. Kept in V1 so the UI can already render an "à venir" hint
// inside Lightning and so the extension's host_permissions are
// exercised early in dev.

import { useEffect, useState } from "react";
import type { PlasmoCSConfig, PlasmoGetStyle } from "plasmo";
import { HaarkSidebar } from "~components/HaarkSidebar";
import { extractCrmContext } from "~lib/crm-url";
import type { CrmContext } from "~lib/types";
import cssText from "data-text:~styles/globals.css";

export const config: PlasmoCSConfig = {
  matches: [
    "https://*.lightning.force.com/*",
    "https://*.my.salesforce.com/*",
  ],
  run_at: "document_idle",
};

export const getStyle: PlasmoGetStyle = () => {
  const style = document.createElement("style");
  style.textContent = cssText;
  return style;
};

export default function SalesforceSidebarMount() {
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
