import Workspace from "@/components/Workspace";
export default function Home() {
  return (
    <>
      <link
        rel="preload"
        as="image"
        type="image/webp"
        href="/harangi.webp"
        fetchPriority="high"
      />
      <Workspace />
    </>
  );
}
