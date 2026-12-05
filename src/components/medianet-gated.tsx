"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import { medianetScriptUrl, medianetTcfVendorId } from "@/lib/ad-config";

type TcData = {
  gdprApplies?: boolean;
  eventStatus?: string;
  purpose?: { consents?: Record<number, boolean> };
  vendor?: { consents?: Record<number, boolean> };
};

type TcfApi = (
  command: "addEventListener",
  version: 2,
  callback: (data: TcData, success: boolean) => void,
) => void;

declare global {
  interface Window {
    __tcfapi?: TcfApi;
  }
}

export function MediaNetGated() {
  const [allowed, setAllowed] = useState(false);
  const vendorId = medianetTcfVendorId;

  useEffect(() => {
    if (!medianetScriptUrl || vendorId === null) return;

    const tcf = window.__tcfapi;
    if (!tcf) return;

    let active = true;
    tcf("addEventListener", 2, (data, success) => {
      if (!active || !success) return;
      if (data.gdprApplies === false) {
        setAllowed(true);
        return;
      }

      if (
        data.eventStatus === "tcloaded" ||
        data.eventStatus === "useractioncomplete"
      ) {
        setAllowed(
          data.purpose?.consents?.[1] === true &&
            data.vendor?.consents?.[vendorId] === true,
        );
      }
    });

    return () => {
      active = false;
    };
  }, [vendorId]);

  if (!allowed || !medianetScriptUrl) return null;
  return <Script src={medianetScriptUrl} strategy="afterInteractive" />;
}
