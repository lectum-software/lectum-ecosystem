import prisma from "@/infra/database/prisma";

export async function referralDashboardAvailable(userId: string) {
  if (
    process.env.BILLING_REFERRALS_ENABLED === "true" &&
    process.env.BILLING_REFERRAL_CHECKOUT_ENABLED === "true"
  )
    return true;
  const profile = await prisma.psychologist_profile.findFirst({
    where: { user_id: userId, deleted: false },
    select: { id: true },
  });
  if (!profile) return false;
  return Boolean(
    await prisma.professional_referral_code.findUnique({
      where: { owner_id: profile.id },
      select: { id: true },
    }),
  );
}
