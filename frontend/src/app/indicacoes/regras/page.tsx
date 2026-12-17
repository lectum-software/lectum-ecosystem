import type { Metadata } from "next";
import { ReferralRulesContent } from "@/components/billing/referral-rules-content";
import { PublicTemplate } from "@/templates/public";

export const metadata: Metadata = {
  title: "Regras do programa de indicações",
  alternates: { canonical: "/indicacoes/regras" },
  robots: { index: false, follow: true },
};

export default function Page() {
  return (
    <PublicTemplate>
      <main className="min-h-dvh w-full bg-surface">
        <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
          <h1 className="break-words text-2xl font-extrabold leading-tight sm:text-3xl">
            Regras do programa de indicações
          </h1>
          <div className="mt-8">
            <ReferralRulesContent />
          </div>
        </div>
      </main>
    </PublicTemplate>
  );
}
