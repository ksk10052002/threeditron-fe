import Buttons from "./Buttons";
import { siteFeatures } from "@/lib/site-features";

const Socials = () => {
  const features = siteFeatures();
  const phone = process.env.BUSINESS_SUPPORT_PHONE?.trim();
  return (
    <nav aria-label="Social and contact links" className="fixed top-1/2 left-0 z-50 flex flex-col">
      {features.whatsapp && (
        <Buttons
          href={`https://wa.me/${features.whatsappNumber}`}
          image="/whatsapp.png"
          alt="WhatsApp enquiries"
        />
      )}
      <Buttons href="https://www.instagram.com/3dit.ron/" image="/instagram.png" alt="Instagram" />
      {phone && /^\+?[0-9]{8,15}$/.test(phone) && (
        <Buttons href={`tel:${phone}`} image="/mobile.png" alt="Call Threeditron" />
      )}
    </nav>
  );
};

export default Socials;
