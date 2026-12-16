type CartItem = {
  product: { id: string; catalogId?: string; name: string; price: number };
  quantity: number;
  preview?: boolean;
};

const key = "cartItems";
const changeEvent = "cart-items-changed";
let fallback: string | undefined;

export function readCart() {
  if (fallback !== undefined) return fallback;
  try {
    return localStorage.getItem(key) ?? "[]";
  } catch {
    return "[]";
  }
}

export const emptyCart = () => "[]";

export function subscribeToCart(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(changeEvent, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(changeEvent, listener);
  };
}

export function parseCart(value: string): CartItem[] {
  try {
    const items = JSON.parse(value);
    return Array.isArray(items) ? items.filter((item) =>
      typeof item?.product?.id === "string" && Number.isInteger(item.quantity) && item.quantity > 0,
    ) : [];
  } catch {
    return [];
  }
}

export function writeCart(items: CartItem[]) {
  const value = JSON.stringify(items);
  try {
    if (items.length) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
    fallback = undefined;
  } catch {
    fallback = value;
  }
  window.dispatchEvent(new Event(changeEvent));
}
