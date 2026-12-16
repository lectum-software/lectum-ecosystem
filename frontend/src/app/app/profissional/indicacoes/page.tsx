import type { Metadata } from "next";
import { ReferralDashboardLogic } from "./logic";
export const metadata: Metadata = {
  title: "Minhas indicações",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <ReferralDashboardLogic />;
}
