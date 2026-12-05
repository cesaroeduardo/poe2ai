import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Luminarch",
    short_name: "Luminarch",
    description: "Path of Exile 2 build, gear, crafting, economy & live companion assistant.",
    start_url: "/",
    display: "standalone",
    background_color: "#090807",
    theme_color: "#090807",
    icons: [
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/images/favicon.png",
        sizes: "141x141",
        type: "image/png",
      },
    ],
  };
}
