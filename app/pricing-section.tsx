import { connection } from "next/server";
import { Suspense } from "react";
import { getPriceSheet } from "@/server/pricing";
import { Pricing } from "./pricing";
import { defaultPricingSheet } from "./pricing-data";

async function CurrentPricing() {
  await connection();
  let sheet = defaultPricingSheet;
  try { sheet = getPriceSheet(); }
  catch (error) { console.error("Could not load the price sheet", error); }
  return <Pricing initialSheet={sheet} />;
}

export function PricingSection() {
  return <Suspense fallback={<Pricing initialSheet={defaultPricingSheet} />}><CurrentPricing /></Suspense>;
}
