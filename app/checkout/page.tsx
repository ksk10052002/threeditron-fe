"use client";

import { useAuth } from "@/app/context/AuthContext";
import { gstStates } from "@/lib/india-states";
import type { CheckoutIntent } from "@/lib/checkout-server";
import Script from "next/script";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";

type CartItem = { product: { id: string; catalogId?: string; name: string; price: number }; quantity: number };
type PaymentCallback = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
type PreparedCheckout = CheckoutIntent & { keyId: string; gatewayOrderId: string };
type CheckoutOptions = {
  key: string; amount: number; currency: string; name: string; order_id: string;
  handler: (payment: PaymentCallback) => Promise<void>;
  modal: { ondismiss: () => void };
  prefill: { name: string; email: string; contact: string }; theme: { color: string };
};

declare global {
  interface Window { Razorpay?: new (options: CheckoutOptions) => { open: () => void }; }
}

const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);
const subscribeToCart = (listener: () => void) => {
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
};
const readCart = () => {
  try { return localStorage.getItem("cartItems") ?? "[]"; } catch { return "[]"; }
};
const emptyCart = () => "[]";

export default function Checkout() {
  const { isAuthenticated, authChecked, user } = useAuth();
  const router = useRouter();
  const key = useRef<{ id: string; payload: string } | null>(null);
  const storedCart = useSyncExternalStore(subscribeToCart, readCart, emptyCart);
  const cartItems = useMemo<CartItem[]>(() => {
    try {
      const items = JSON.parse(storedCart);
      return Array.isArray(items) ? items.filter((item) => typeof item?.product?.id === "string" && Number.isInteger(item.quantity)) : [];
    } catch { return []; }
  }, [storedCart]);
  const [checkout, setCheckout] = useState<PreparedCheckout | null>(null);
  const [opening, setOpening] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [discountCode, setDiscountCode] = useState("");
  const [shippingMethod, setShippingMethod] = useState("standard");
  const [shippingDetails, setShippingDetails] = useState({ name: "", phone: "", address: "", city: "", state: "", pincode: "" });

  useEffect(() => {
    if (authChecked && !isAuthenticated) {
      localStorage.setItem("redirectAfterLogin", "/checkout");
      router.push("/login");
    }
  }, [authChecked, isAuthenticated, router]);

  async function startReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (opening || checkout || cartItems.length === 0) return;
    const details = {
      items: cartItems.map(({ product, quantity }) => ({ id: product.catalogId ?? product.id, quantity })),
      name: shippingDetails.name, phone: shippingDetails.phone,
      address: [shippingDetails.address, shippingDetails.city, gstStates[shippingDetails.state]].join(", "),
      postalCode: shippingDetails.pincode, discountCode: discountCode.trim(),
      stateCode: shippingDetails.state, shippingMethod,
    };
    const payload = JSON.stringify(details);
    if (key.current?.payload !== payload) key.current = { id: crypto.randomUUID(), payload };
    setOpening(true);
    try {
      const response = await fetch("/api/create-order", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...details, requestKey: key.current.id }),
      });
      const result = await response.json();
      if (!response.ok || !result.gatewayOrderId) throw new Error(result.error || "Checkout is unavailable.");
      setCheckout(result);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to review the order.");
    } finally {
      setOpening(false);
    }
  }

  function openPayment() {
    if (!checkout || opening || awaitingConfirmation) return;
    if (checkout.expiresAt <= Date.now() / 1000) {
      setCheckout(null);
      key.current = null;
      toast.error("Your reservation expired. Please review the cart again.");
      return;
    }
    if (!window.Razorpay) { toast.error("The payment window is loading. Please try again."); return; }
    setOpening(true);
    try {
      new window.Razorpay({
        key: checkout.keyId, amount: checkout.totals.totalPaise, currency: checkout.currency,
        name: "THREEDITRON", order_id: checkout.gatewayOrderId,
        prefill: { name: shippingDetails.name, email: user?.email ?? "", contact: shippingDetails.phone },
        theme: { color: "#FFEB3B" }, modal: { ondismiss: () => setOpening(false) },
        handler: async (payment) => {
          setAwaitingConfirmation(true);
          try {
            const response = await fetch("/api/verify-payment", {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ intentId: checkout.id, ...payment }),
            });
            const result = await response.json();
            if (response.ok && result.status === "confirmed") {
              localStorage.removeItem("cartTotal");
              localStorage.removeItem("cartItems");
              toast.success("Purchase confirmed!", { id: result.orderNumber });
              router.push("/checkout/success");
            }
          } catch { /* The webhook and order history provide recovery after a network failure. */ }
          finally { setOpening(false); }
        },
      }).open();
    } catch {
      setOpening(false);
      toast.error("Unable to open the payment window.");
    }
  }
  if (!authChecked || !isAuthenticated) return null;

  return (
    <section className="flex min-h-screen items-center justify-center bg-black/80 px-4">
      <form
        onSubmit={startReview}
        className="bg-zinc-900/90 backdrop-blur-sm p-8 rounded-xl border border-yellow-500/20 shadow-lg w-full max-w-lg"
      >
        <h1 className="text-2xl font-bold text-yellow-500 mb-6 text-center">
          Checkout
        </h1>
        {user?.emailVerified !== true && <p className="mb-4 text-sm text-yellow-300">Please <a className="underline" href="/verify-email">verify your email</a> before checking out.</p>}

        {/* Order Summary */}
        {cartItems.length > 0 && (
          <div className="mb-6 space-y-3">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
              Order Summary
            </h2>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {(checkout?.items ?? cartItems).map((item) => (
                <div
                  key={item.product.id}
                  className="flex justify-between items-center text-sm border-b border-zinc-800 pb-2"
                >
                  <span className="text-white truncate mr-4">
                    {item.product.name}{" "}
                    <span className="text-gray-500">×{item.quantity}</span>
                  </span>
                  <span className="text-yellow-500 font-bold shrink-0">
                    {checkout ? money(item.product.price * item.quantity * 100) : null}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {checkout && <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />}
        <fieldset disabled={!!checkout || opening} className="mb-6 space-y-4 border-t border-zinc-800 pt-6">
          <legend className="px-0 text-sm font-semibold uppercase tracking-wider text-gray-400">
            Delivery Details
          </legend>

          <div>
            <label htmlFor="shipping-name" className="mb-1 block text-xs font-medium text-gray-300">
              Full name
            </label>
            <input
              id="shipping-name"
              required
              value={shippingDetails.name}
              onChange={(event) => setShippingDetails({ ...shippingDetails, name: event.target.value })}
              className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-sm text-white outline-none transition focus:border-yellow-500"
              placeholder="Your full name"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="shipping-email" className="mb-1 block text-xs font-medium text-gray-300">
                Email address
              </label>
              <input
                id="shipping-email"
                type="email"
                readOnly
                value={user?.email ?? ""}
                className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-sm text-white outline-none transition focus:border-yellow-500"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label htmlFor="shipping-phone" className="mb-1 block text-xs font-medium text-gray-300">
                Phone number
              </label>
              <input
                id="shipping-phone"
                type="tel"
                required
                value={shippingDetails.phone}
                onChange={(event) => setShippingDetails({ ...shippingDetails, phone: event.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-sm text-white outline-none transition focus:border-yellow-500"
                placeholder="98765 43210"
              />
            </div>
          </div>

          <div>
            <label htmlFor="shipping-address" className="mb-1 block text-xs font-medium text-gray-300">
              Delivery address
            </label>
            <textarea
              id="shipping-address"
              required
              rows={3}
              value={shippingDetails.address}
              onChange={(event) => setShippingDetails({ ...shippingDetails, address: event.target.value })}
              className="w-full resize-none rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-sm text-white outline-none transition focus:border-yellow-500"
              placeholder="House/flat number, street, locality"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="shipping-city" className="mb-1 block text-xs font-medium text-gray-300">City</label>
              <input id="shipping-city" required value={shippingDetails.city} onChange={(event) => setShippingDetails({ ...shippingDetails, city: event.target.value })} className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-sm text-white outline-none transition focus:border-yellow-500" />
            </div>
            <div>
              <label htmlFor="shipping-state" className="mb-1 block text-xs font-medium text-gray-300">State</label>
              <select id="shipping-state" required value={shippingDetails.state} onChange={(event) => setShippingDetails({ ...shippingDetails, state: event.target.value })} className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-sm text-white">
                <option value="">Select state</option>
                {Object.entries(gstStates).sort(([, a], [, b]) => a.localeCompare(b)).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="shipping-pincode" className="mb-1 block text-xs font-medium text-gray-300">Pincode</label>
              <input id="shipping-pincode" required inputMode="numeric" pattern="[1-9][0-9]{5}" title="Enter a 6-digit pincode" value={shippingDetails.pincode} onChange={(event) => setShippingDetails({ ...shippingDetails, pincode: event.target.value })} className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-sm text-white outline-none transition focus:border-yellow-500" placeholder="123456" />
            </div>
          </div>
          <div>
            <label htmlFor="shipping-method" className="mb-1 block text-xs font-medium text-gray-300">Delivery method</label>
            <select id="shipping-method" value={shippingMethod} onChange={(event) => setShippingMethod(event.target.value)} className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-sm text-white">
              <option value="standard">Standard</option>
              <option value="express">Express</option>
            </select>
          </div>
          <div>
            <label htmlFor="discount-code" className="mb-1 block text-xs font-medium text-gray-300">Discount code (optional)</label>
            <input id="discount-code" maxLength={40} value={discountCode} onChange={(event) => setDiscountCode(event.target.value)} className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-sm text-white" />
          </div>
        </fieldset>
        {checkout && (
          <dl className="mb-6 space-y-2 text-sm text-gray-300">
            <div className="flex justify-between"><dt>Products</dt><dd>{money(checkout.totals.subtotalPaise)}</dd></div>
            {checkout.totals.discountPaise > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>−{money(checkout.totals.discountPaise)}</dd></div>}
            <div className="flex justify-between"><dt>Shipping</dt><dd>{money(checkout.totals.shippingPaise)}</dd></div>
            <div className="flex justify-between"><dt>Taxable value</dt><dd>{money(checkout.totals.taxablePaise)}</dd></div>
            {checkout.totals.igstPaise > 0 ? (
              <div className="flex justify-between"><dt>IGST</dt><dd>{money(checkout.totals.igstPaise)}</dd></div>
            ) : <>
              <div className="flex justify-between"><dt>CGST</dt><dd>{money(checkout.totals.cgstPaise)}</dd></div>
              <div className="flex justify-between"><dt>SGST</dt><dd>{money(checkout.totals.sgstPaise)}</dd></div>
            </>}
            <div className="flex justify-between border-t border-zinc-800 pt-2 font-bold text-yellow-500"><dt>Total</dt><dd>{money(checkout.totals.totalPaise)}</dd></div>
          </dl>
        )}
        {awaitingConfirmation && <p role="status" className="mb-4 text-sm text-yellow-400">We’re confirming your payment. <a className="underline" href="/my-orders">Check your orders</a> before trying again.</p>}

        <button
          type={checkout ? "button" : "submit"}
          onClick={checkout ? openPayment : undefined}
          disabled={opening || awaitingConfirmation || cartItems.length === 0 || user?.emailVerified !== true}
          className="w-full rounded-xl bg-yellow-500 py-3 font-bold text-black hover:bg-yellow-400 disabled:opacity-50"
        >
          {opening ? "Please wait…" : checkout ? "Pay " + money(checkout.totals.totalPaise) + " with Razorpay" : "Review order total"}
        </button>

        <button
          type="button"
          onClick={() => router.push("/shop")}
          className="w-full mt-3 text-gray-400 hover:text-white text-sm py-2 transition"
        >
          ← Back to Shop
        </button>
      </form>
    </section>
  );
}
