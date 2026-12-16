import AccountAction from "@/app/components/AccountAction";

export default async function VerifyEmailPage({ searchParams }: {
  searchParams: Promise<{ delivery?: string | string[] }>;
}) {
  const { delivery } = await searchParams;
  return <AccountAction mode="verify-email" delivery={delivery === "sent" || delivery === "failed" ? delivery : undefined} />;
}
