"use client";

import { useEffect, useRef } from "react";
import { currentUtm } from "@/lib/analytics/utm";

/** This visit's campaign tags as hidden fields, so the server can credit a signup to its campaign (decision 021). */
export function UtmFields() {
  const source = useRef<HTMLInputElement>(null);
  const campaign = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const utm = currentUtm();
    if (source.current) source.current.value = utm.utm_source ?? "";
    if (campaign.current) campaign.current.value = utm.utm_campaign ?? "";
  }, []);
  return (
    <>
      <input ref={source} type="hidden" name="utm_source" defaultValue="" />
      <input ref={campaign} type="hidden" name="utm_campaign" defaultValue="" />
    </>
  );
}
