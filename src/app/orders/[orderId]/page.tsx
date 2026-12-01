import { OrderScreen } from "@/components/checkout";
export const metadata = { title: "Order details", robots: { index: false, follow: false } };
export default async function Order({ params }: { params: Promise<{ orderId: string }> }) {
  return <OrderScreen id={(await params).orderId}/>;
}
