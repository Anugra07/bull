import Workspace from "@/components/Workspace";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  return (
    <>
      <link
        rel="preload"
        as="image"
        type="image/webp"
        href="/harangi.webp"
        fetchPriority="high"
      />
      <Workspace key={id || "demo"} selected={id} />
    </>
  );
}
