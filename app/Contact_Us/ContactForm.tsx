"use client";

import toast from "react-hot-toast";

import React, { SubmitEventHandler, useState } from "react";
import axios from "axios";

// export const metadata = {
//   title: "Contact THREEDITRON",
//   description:
//     "Contact THREEDITRON for professional 3D printing services in India.",
// };

export default function ContactForm({ product }: { product?: string }) {
    const [form, setForm] = useState({
        name: "",
        email: "",
        message: product ? `I’m interested in ${product}. Please let me know about availability and delivery.` : "",
    });

    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit: SubmitEventHandler<HTMLFormElement> = async (e) => {
        e.preventDefault();
        if (submitting) return;
        const details = { name: form.name.trim(), email: form.email.trim(), message: form.message.trim() };
        if (!details.name || !details.message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)) {
            setError("Enter your name, a valid email address, and a message.");
            return;
        }

        setError("");
        setSubmitting(true);
        try {
            await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/contact`, details, { timeout: 12_000 });
            setForm({ name: "", email: "", message: "" });
            toast.success("Message sent.");
        } catch {
            setError("We couldn’t send your message. Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <form
                    onSubmit={handleSubmit}
                    className="space-y-6 border border-yellow-500/30 p-4 sm:p-8 rounded-xl"
                >
                    {/* ERROR MESSAGE */}
                    {error && <p role="alert" className="text-red-500 text-sm">{error}</p>}

                    <input
                        type="text"
                        aria-label="Your name"
                        required
                        value={form.name}
                        placeholder="Your Name"
                        className="w-full p-3 rounded bg-gray-800 focus:outline-none"
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />

                    <input
                        type="email"
                        aria-label="Your email"
                        required
                        value={form.email}
                        placeholder="Your Email"
                        className="w-full p-3 rounded bg-gray-800 focus:outline-none"
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />

                    <textarea
                        aria-label="Your message"
                        required
                        value={form.message}
                        placeholder="Your Message"
                        rows={5}
                        className="w-full p-3 rounded bg-gray-800 focus:outline-none"
                        onChange={(e) => setForm({ ...form, message: e.target.value })}
                    />

                    <button
                        type="submit"
                        disabled={submitting || !form.name || !form.email || !form.message}
                        className={`w-full py-3 rounded-lg font-bold ${submitting || !form.name || !form.email || !form.message
                            ? "bg-gray-600 cursor-not-allowed"
                            : "bg-yellow-500 hover:bg-yellow-400 text-black"
                            }`}
                    >
                        {submitting ? "Sending…" : "Send Message"}
                    </button>
        </form>
    );
}






