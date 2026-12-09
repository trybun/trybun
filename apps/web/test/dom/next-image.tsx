/**
 * `next/image` outside Next.js, for
 * `vi.mock('next/image', async () => ({ default: (await import('…/next-image.js')).NextImage }))`: a
 * plain image with its source, text and size. The props of Next.js's optimisation (`priority`,
 * `unoptimized`, `placeholder`…) never reach the DOM, where React would report them (#730).
 */
export function NextImage({
  src,
  alt,
  width,
  height,
  className,
}: {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
}) {
  // A test of a page renders the image as the page would, without the image server of Next.js.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} width={width} height={height} className={className} />;
}
