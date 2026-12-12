/** Static export so GitHub Pages can host the built files later. Do not change .github/.
 * Relative asset prefix keeps /_next working under a project Pages path
 * (https://<user>.github.io/meme-coin-explorer/...).
 */
const nextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
  assetPrefix: ".",
};
export default nextConfig;
