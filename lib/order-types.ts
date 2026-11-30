export type OrderStatus = "confirmed" | "processing" | "shipped" | "out_for_delivery" | "delivered" | "cancelled";

export type StoreOrder = {
  id: string; orderNumber: string; customerName: string; customerEmail: string; customerPhone: string; shippingAddress: string;
  items: { product: { id: string; name: string; price: number }; quantity: number }[]; totalAmount: number; paymentId: string;
  status: OrderStatus; courierName?: string | null; trackingNumber?: string | null; trackingUrl?: string | null; estimatedDelivery?: string | null; createdAt: string; updatedAt: string;
};

export const orderStatusLabels: Record<OrderStatus, string> = { confirmed: "Order confirmed", processing: "Processing", shipped: "Shipped", out_for_delivery: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled" };
