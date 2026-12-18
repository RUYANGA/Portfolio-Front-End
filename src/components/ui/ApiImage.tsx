import Image, { type ImageProps } from "next/image";

/** Hosts next.config.mjs lets the image optimiser fetch from (mirrors its remotePatterns). */
const OPTIMISED = /^(\/(?!\/)|https?:\/\/(api\.ruyanga\.com|localhost:8000)\/media\/)/;

/**
 * An image from the API or /public, resized and served as AVIF/WebP by next/image.
 * Width and height give the aspect ratio and the largest size requested; the CSS of the frame
 * around it still decides how it's laid out. Anything from another host is shown as-is
 * rather than failing.
 */
export default function ApiImage({ src, alt, ...rest }: Omit<ImageProps, "src"> & { src: string }) {
  const apiHost = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
  const optimised = OPTIMISED.test(src) || (!!apiHost && src.startsWith(`${apiHost}/media/`));
  return <Image src={src} alt={alt} unoptimized={!optimised} {...rest} />;
}
