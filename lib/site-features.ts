export type SiteFeatures = {
  registration: boolean;
  customerLogin: boolean;
  checkout: boolean;
  payments: boolean;
  stlUploads: boolean;
  quotes: boolean;
  whatsapp: boolean;
  whatsappNumber?: string;
};

export function siteFeatures(): SiteFeatures {
  const number = process.env.BUSINESS_WHATSAPP_NUMBER?.trim();
  const whatsappNumber = number && /^[1-9][0-9]{7,14}$/.test(number) ? number : undefined;
  return {
    registration: process.env.FEATURE_REGISTRATION === "true",
    customerLogin: process.env.FEATURE_CUSTOMER_LOGIN === "true",
    checkout: process.env.FEATURE_CHECKOUT === "true",
    payments: process.env.FEATURE_PAYMENTS === "true",
    stlUploads: process.env.FEATURE_STL_UPLOADS === "true",
    quotes: process.env.FEATURE_QUOTES === "true",
    whatsapp: process.env.FEATURE_WHATSAPP_ENQUIRIES === "true" && !!whatsappNumber,
    whatsappNumber,
  };
}

export function checkoutIsAvailable(features: SiteFeatures) {
  return features.checkout && features.payments && features.customerLogin;
}
