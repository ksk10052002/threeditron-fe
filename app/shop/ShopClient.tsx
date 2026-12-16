"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  ShoppingCart,
  Search,
  Trash2,
  Plus,
  Minus,
  X,
  Cpu,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useAuth } from "../context/AuthContext";
import { useRouter, useSearchParams } from "next/navigation";
import type { Product } from "./data";
import { useSiteFeatures } from "@/app/context/SiteFeaturesContext";
import { canAddToCart, checkoutIsAvailable } from "@/lib/site-features";
import { emptyCart, parseCart, readCart, subscribeToCart, writeCart } from "@/lib/cart-storage";
import ProductEnquiry from "@/app/components/ProductEnquiry";

interface CartItem {
  product: Product;
  quantity: number;
  preview: boolean;
}

const getProductImage = (product: Product) =>
  product.image.find((image) => image.startsWith("/") || image.startsWith("https://"));

export default function ShopClient({ displayedProducts, unavailable }: { displayedProducts: Product[]; unavailable: boolean }) {
  const features = useSiteFeatures();
  const canCheckout = checkoutIsAvailable(features);
  const cartEnabled = features.cart || canCheckout;
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queuedSlug = searchParams.get("addToCart");
  const queuedProduct = displayedProducts.find((product) => product.id === queuedSlug && canAddToCart(features, product));
  const storedCart = useSyncExternalStore(subscribeToCart, readCart, emptyCart);
  const resolveCart = useCallback((value: string): CartItem[] => parseCart(value).flatMap((item) => {
    const product = displayedProducts.find(({ id }) => id === item.product.id);
    if (!product || !canAddToCart(features, product)) return [];
    return [{ product, quantity: Math.min(product.stock, 20, item.quantity), preview: !product.catalogId }];
  }), [displayedProducts, features]);
  const cart = resolveCart(storedCart);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const searchTerm = searchParams.get("search") ?? "";

  const handleAddToCart = useCallback((product: Product) => {
    if (!canAddToCart(features, product)) return;
    const current = resolveCart(readCart());
    if (current.some((item) => item.product.id === product.id)) {
      writeCart(current.map((item) => item.product.id === product.id
        ? { ...item, quantity: Math.min(product.stock, 20, item.quantity + 1) }
        : item));
    } else {
      writeCart([...current, { product, quantity: 1, preview: !product.catalogId }]);
    }
    setIsCartOpen(true);
  }, [features, resolveCart]);

  useEffect(() => {
    if (!queuedProduct) return;

    const timer = window.setTimeout(() => {
      const url = new URL(window.location.href);
      if (url.searchParams.get("addToCart") !== queuedProduct.id) return;
      url.searchParams.delete("addToCart");
      window.history.replaceState(null, "", url);
      handleAddToCart(queuedProduct);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [handleAddToCart, queuedProduct]);

  const setSearchTerm = (term: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (term) {
      params.set("search", term);
    } else {
      params.delete("search");
    }
    const query = params.toString();
    router.replace(query ? `/shop?${query}` : "/shop", { scroll: false });
  };

  const handleUpdateQty = (id: string, delta: number) => {
    writeCart(resolveCart(readCart())
      .map((item) => item.product.id === id
        ? { ...item, quantity: Math.min(item.product.stock, 20, item.quantity + delta) }
        : item)
      .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveFromCart = (id: string) => {
    writeCart(resolveCart(readCart()).filter((item) => item.product.id !== id));
  };

  const filteredProducts = displayedProducts.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.specs.some((spec) =>
        spec.toLowerCase().includes(searchTerm.toLowerCase()),
      );
    const matchesCategory =
      activeCategory === "all" || p.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartSubtotal = cart.reduce(
    (acc, item) => acc + item.product.price * item.quantity,
    0,
  );
  return (
    <div className="min-h-screen bg-black text-white py-16 px-6 font-sans">
      <div className="max-w-7xl mx-auto">
        {/* HEADER SECTION */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div>
            <h1 className="text-4xl font-black tracking-tight">
              Electronics <span className="text-yellow-500">Shop</span>
            </h1>
            <p className="text-gray-400 mt-2">
              Premium components, sensors, microcontrollers and 3D printing
              filaments.
            </p>
          </div>

          <div className="flex items-center gap-4">
            {/* Search */}
            <div className="relative min-w-0 flex-1 md:flex-none">
              <input
                type="text"
                placeholder="Search components..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-zinc-900 border border-yellow-500/20 text-white rounded-xl py-2.5 pl-10 pr-4 focus:outline-none focus:border-yellow-500 transition w-full text-sm md:w-64"
              />
              <Search
                className="absolute left-3 top-3 text-gray-500"
                size={16}
              />
            </div>

            {cartEnabled && <button type="button" aria-label="Open shopping cart"
              onClick={() => setIsCartOpen(true)}
              className="relative bg-yellow-500 text-black p-3 rounded-xl hover:bg-yellow-400 transition shadow-[0_0_15px_rgba(234,179,8,0.2)] flex shrink-0 items-center gap-2 font-bold"
            >
              <ShoppingCart size={18} />
              {cartCount > 0 && (
                <span className="bg-black text-yellow-500 text-xs px-2 py-0.5 rounded-full font-black border border-yellow-500/20">
                  {cartCount}
                </span>
              )}
            </button>}
          </div>
        </div>

        {/* LAYOUT CONTAINER */}
        <div className="flex flex-col lg:flex-row gap-8">
          {/* SIDEBAR FILTER */}
          <div className="w-full lg:w-64 shrink-0 bg-zinc-950/40 p-6 rounded-2xl border border-yellow-500/10 h-fit">
            <h3 className="text-yellow-500 font-bold text-base mb-4 flex items-center gap-2">
              <Cpu size={16} /> Categories
            </h3>
            <div className="flex flex-row lg:flex-col overflow-x-auto lg:overflow-x-visible gap-2 pb-2 lg:pb-0">
              {[
                { id: "all", label: "All Items" },
                { id: "designs", label: "3D Printed Designs" },
                { id: "filaments", label: "3D Filaments" },
                { id: "microcontrollers", label: "Microcontrollers" },
                { id: "sensors", label: "Sensors & Modules" },
                { id: "motors", label: "Motors & Actuators" },
                { id: "power", label: "Power & Chargers" },
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`text-left px-4 py-2.5 rounded-xl text-sm transition font-semibold whitespace-nowrap lg:whitespace-normal w-fit lg:w-full ${activeCategory === cat.id
                    ? "bg-yellow-500/10 text-yellow-500 border border-yellow-500/20 shadow-[0_0_15px_rgba(234,179,8,0.05)]"
                    : "text-gray-400 hover:text-white border border-transparent hover:bg-zinc-900/50"
                    }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="mt-8 pt-6 border-t border-zinc-900 text-xs text-gray-500 space-y-2">
              <p>⚡ Fast delivery across India</p>

              <p>🛠️ 100% genuine components tested in-house</p>
            </div>
          </div>

          {/* PRODUCTS GRID */}
          <div className="flex-1">
            {unavailable ? (
              <p role="status">The catalogue is temporarily unavailable. <Link className="text-yellow-500 underline" href="/Contact_Us">Contact us</Link> for product enquiries.</p>
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-20 border border-dashed border-yellow-500/10 rounded-3xl bg-zinc-950/20">
                <p className="text-gray-500 text-lg">
                  No components found matching your criteria.
                </p>
                <button
                  onClick={() => {
                    setSearchTerm("");
                    setActiveCategory("all");
                  }}
                  className="text-yellow-500 text-sm font-semibold mt-4 underline"
                >
                  Clear filters & search
                </button>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map((product) => (
                  <div
                    key={product.id}
                    className="group border border-yellow-500/10 rounded-2xl bg-zinc-950/50 p-5 flex flex-col justify-between hover:border-yellow-500/40 hover:shadow-[0_0_30px_rgba(234,179,8,0.06)] transition-all duration-300"
                  >
                    <Link href={`/shop/${product.id}`}>

                      <div>
                        <div className="h-36 bg-zinc-900 rounded-xl mb-4 flex items-center justify-center border border-yellow-500/5 relative overflow-hidden group-hover:border-yellow-500/10 transition-colors">
                          {getProductImage(product) ? (
                            <Image unoptimized
                              src={getProductImage(product) ?? ""}
                              alt={product.name}
                              fill
                              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                              className="object-cover object-center scale-110 transition-transform duration-500 group-hover:scale-125"
                            />
                          ) : (
                            <Cpu
                              className="text-yellow-500/20 group-hover:scale-110 group-hover:text-yellow-500/30 transition-all duration-300"
                              size={64}
                            />
                          )}
                          <span className="absolute bottom-2.5 left-3 text-[10px] text-yellow-500 font-bold tracking-wider uppercase bg-black/60 px-2 py-0.5 rounded border border-zinc-800">
                            {product.category}
                          </span>
                        </div>

                        {/* Title */}
                        <h3 className="font-bold text-base mb-2 group-hover:text-yellow-500 transition-colors line-clamp-1">
                          {product.name}
                        </h3>

                        {/* Specs */}
                        <ul className="space-y-1 mb-4 text-xs text-gray-400">
                          {product.specs.slice(0, 3).map((spec, i) => (
                            <li key={i} className="flex items-center gap-1.5">
                              <span className="w-1 h-1 bg-yellow-500 rounded-full"></span>
                              <span className="line-clamp-1">{spec}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </Link>
                    <div>
                      {/* Price and Stock */}
                      <div className="flex items-center justify-between border-t border-zinc-900 pt-3 mb-4">
                        <div>
                          <span className="text-xs text-gray-500 block">
                            Price
                          </span>
                          <span className="text-xl font-black text-white">
                            ₹{product.price}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-xs text-gray-500 block">
                            Availability
                          </span>
                          <span
                            className={`text-xs font-bold ${product.stock > 15 ? "text-emerald-500" : "text-amber-500"}`}
                          >
                            {!product.catalogId ? "On request" : product.stock === 0 ? "Out of stock" : product.stock > 15
                              ? "In Stock"
                              : `Only ${product.stock} left`}
                          </span>
                        </div>
                      </div>

                      {canAddToCart(features, product) ? <button type="button"
                        onClick={() => handleAddToCart(product)}
                        className="w-full bg-zinc-900 hover:bg-yellow-500 hover:text-black border border-yellow-500/30 hover:border-yellow-500 font-bold py-2 px-4 rounded-xl text-sm transition duration-300 flex items-center justify-center gap-2"
                      >
                        <ShoppingCart size={16} />
                        <span>Add to Cart</span>
                      </button> : <ProductEnquiry name={product.name} />}
                      <Link
                        href={`/shop/${product.id}`}
                        className="mt-3 flex items-center justify-center gap-1.5 text-xs font-bold text-yellow-500 transition hover:text-yellow-400"
                      >
                        View product details
                        <ArrowRight size={14} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* SLIDING CART SIDEBAR */}
        {cartEnabled && isCartOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden font-sans">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setIsCartOpen(false)}
            ></div>
            <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
              <div className="w-screen max-w-md bg-zinc-950 border-l border-yellow-500/20 text-white flex flex-col justify-between shadow-[0_0_50px_rgba(0,0,0,0.8)]">
                {/* Cart Head */}
                <div className="px-6 py-6 border-b border-zinc-900 flex justify-between items-center bg-black">
                  <h2 className="text-xl font-bold flex items-center gap-2">
                    <ShoppingCart className="text-yellow-500" size={22} />
                    <span>Your Shopping Cart</span>
                  </h2>
                  <button
                    type="button"
                    aria-label="Close shopping cart"
                    onClick={() => setIsCartOpen(false)}
                    className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-zinc-900 transition"
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* Cart Items List */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                  {cart.length === 0 ? (
                    <div className="text-center py-20 space-y-4">
                      <ShoppingCart
                        className="mx-auto text-zinc-700"
                        size={48}
                      />
                      <p className="text-gray-400 font-semibold">
                        Your cart is empty.
                      </p>
                      <button
                        onClick={() => setIsCartOpen(false)}
                        className="text-yellow-500 font-bold hover:underline"
                      >
                        Keep browsing components
                      </button>
                    </div>
                  ) : (
                    cart.map((item) => (
                      <div
                        key={item.product.id}
                        className="flex gap-4 border-b border-zinc-900 pb-4"
                      >
                        <div className="relative w-16 h-16 bg-zinc-900 border border-zinc-800 rounded-xl flex items-center justify-center shrink-0 overflow-hidden">
                          {getProductImage(item.product) ? (
                            <Image unoptimized
                              src={getProductImage(item.product) ?? ""}
                              alt={item.product.name}
                              fill
                              sizes="64px"
                              className="object-cover"
                            />
                          ) : (
                            <Cpu className="text-yellow-500/35" size={24} />
                          )}
                        </div>
                        <div className="flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between items-start">
                              <h4 className="font-bold text-sm text-white line-clamp-1">
                                {item.product.name}
                              </h4>
                              <button
                                type="button"
                                aria-label={`Remove ${item.product.name}`}
                                onClick={() =>
                                  handleRemoveFromCart(item.product.id)
                                }
                                className="text-gray-500 hover:text-red-500 p-0.5"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                            <span className="text-xs text-gray-500 font-medium">
                              ₹{item.product.price} each
                            </span>
                            {item.preview && <p className="text-xs text-zinc-400">Availability on request</p>}
                          </div>
                          <div className="flex justify-between items-center mt-2">
                            <div className="flex items-center gap-2.5 border border-zinc-800 bg-zinc-900/60 px-2 py-0.5 rounded-lg">
                              <button
                                type="button"
                                aria-label={`Decrease quantity of ${item.product.name}`}
                                onClick={() =>
                                  handleUpdateQty(item.product.id, -1)
                                }
                                className="text-gray-400 hover:text-white p-0.5"
                              >
                                <Minus size={12} />
                              </button>
                              <span className="text-xs font-bold text-yellow-500 min-w-4 text-center">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase quantity of ${item.product.name}`}
                                onClick={() =>
                                  handleUpdateQty(item.product.id, 1)
                                }
                                className="text-gray-400 hover:text-white p-0.5"
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                            <span className="text-sm font-black text-white">
                              ₹{item.product.price * item.quantity}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Cart Summary */}
                {cart.length > 0 && (
                  <div className="p-6 bg-black border-t border-zinc-900 space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm text-gray-400">
                        <span>Subtotal</span>
                        <span>₹{cartSubtotal}</span>
                      </div>
                      {canCheckout && <p className="text-xs text-gray-400">Shipping, discounts and GST are calculated when you review your order.</p>}
                    </div>

                    {canCheckout ? <button type="button"
                      onClick={() => {
                        writeCart(cart);

                        if (!isAuthenticated) {
                          // Set redirect flag so login/signup sends user to checkout after auth
                          localStorage.setItem(
                            "redirectAfterLogin",
                            "/checkout",
                          );
                          router.push("/login");
                        } else {
                          setIsCartOpen(false);
                          router.push("/checkout");
                        }
                      }}
                      className="w-full bg-yellow-500 text-black py-3 rounded-xl font-bold hover:bg-yellow-400 transition text-center shadow-[0_0_20px_rgba(234,179,8,0.2)] block"
                    >
                      Proceed to Checkout
                    </button> : <p className="text-sm text-zinc-400">Online checkout is currently unavailable.</p>}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* CHECKOUT MODAL */}
      </div>
    </div >
  );
}
