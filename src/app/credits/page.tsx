import Link from "next/link";
import { Coins, LockKeyhole, ShieldCheck } from "lucide-react";
import { CreditSelector } from "@/components/credit-selector";
import { Morgan } from "@/components/adventure-art";
import { PaymentMarks, preferredCurrency } from "@/components/navigation";
import { queryValue, type Search } from "@/components/archive-page";
import { storeSettings } from "@/server/economy";
import { currentUser } from "@/server/identity";
import { paymentConfig } from "@/server/config";
import { investigationReturn, minimumForCredits } from "@/lib/credits";

export const metadata = { title: "Credit Store" };

export default async function CreditsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [currency, settings, user, params] = await Promise.all([preferredCurrency(), storeSettings(), currentUser(), searchParams]);
  const path = investigationReturn(queryValue(params, "return"));
  const shortfall = Math.min(100, Math.max(0, Number(queryValue(params, "shortfall")) || 0));
  const config = paymentConfig();
  const initial = path && shortfall ? minimumForCredits(shortfall, currency, settings)?.amount : undefined;
  return <div className="v3-store wrap">
    <section className="store-heading">
      <div><div className="v3-kicker"><Coins size={17}/> Credit Store</div><h1>Your next mystery awaits.</h1><p>Choose your amount, receive Investigation Credits and explore mysteries at your own pace.</p>
      {user && <Link className="text-link" href="/wallet">Your wallet · {user.wallet?.balance ?? 0} credits</Link>}</div>
      <Morgan expression="encouraging"/>
    </section>
    <div className="credit-panel">
      <CreditSelector initialCurrency={currency} initialAmount={initial} settings={settings} returnPath={path} available={config.ready && config.credits} tax={config.automaticTax}/>
      <PaymentMarks/>
      <div className="store-assurances"><span><ShieldCheck size={17}/> Secure hosted checkout</span><span><LockKeyhole size={17}/> Credits unlock story scenes</span><Link href="/legal/credits">Credit policy</Link></div>
    </div>
    {path && <Link className="back-link" href={path}>Return to your investigation</Link>}
  </div>;
}
