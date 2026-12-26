import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "leaflet/dist/leaflet.css";
import "../styles/globals.css";
import Header from "@/components/Header";
export const metadata = {
  title: "Bull · Forest carbon screening",
  description:
    "Screen a land parcel with ten years of biomass maps. Inspect uncertainty, compare field inventories and export a georeferenced report.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Header />
        <main>{children}</main>
      </body>
    </html>
  );
}
