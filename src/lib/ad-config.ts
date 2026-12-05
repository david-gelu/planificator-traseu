const adsEnabled = process.env.NEXT_PUBLIC_ADS_ENABLED === "true";
const googleCmpPublished =
  process.env.NEXT_PUBLIC_GOOGLE_CMP_PUBLISHED === "true";
const adsenseClientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim() ?? "";
const medianetCid = process.env.NEXT_PUBLIC_MEDIANET_CID?.trim() ?? "";
const parsedMedianetVendorId = Number(
  process.env.NEXT_PUBLIC_MEDIANET_TCF_VENDOR_ID,
);

export const googleAdsenseScriptUrl =
  adsEnabled && googleCmpPublished && /^ca-pub-\d{16}$/.test(adsenseClientId)
    ? `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClientId}`
    : null;

export const adsIntegrationActive = googleAdsenseScriptUrl !== null;

export const medianetTcfVendorId =
  Number.isSafeInteger(parsedMedianetVendorId) && parsedMedianetVendorId > 0
    ? parsedMedianetVendorId
    : null;

export const medianetScriptUrl =
  adsIntegrationActive && medianetCid.length > 0 && medianetTcfVendorId !== null
    ? `https://contextual.media.net/dmedianet.js?cid=${encodeURIComponent(medianetCid)}`
    : null;
