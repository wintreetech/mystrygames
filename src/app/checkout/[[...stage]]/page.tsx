import { notFound } from "next/navigation";
import { NewCheckout, OrderScreen } from "@/components/checkout";
import { queryValue, type Search } from "@/components/archive-page";
export const metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default async function Checkout({ params, searchParams }: { params: Promise<{ stage?: string[] }>; searchParams: Promise<Search> }) {
  const { stage = [] } = await params;
  const search = await searchParams;
  if (!stage.length) return <NewCheckout search={search}/>;
  const [variant] = stage;
  const id = queryValue(search, "order");
  if (stage.length !== 1 || !id || (variant !== "success" && variant !== "cancelled" && variant !== "simulation")) notFound();
  return <OrderScreen id={id} variant={variant}/>;
}
