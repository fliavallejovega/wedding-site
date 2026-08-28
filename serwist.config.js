import { serwist } from "@serwist/next/config";

const revision = process.env.VERCEL_GIT_COMMIT_SHA ?? "local";

export default serwist({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  precachePrerendered: false,
  additionalPrecacheEntries: [{ url: "/~offline", revision }],
});
