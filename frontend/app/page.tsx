import Workspace from "@/components/Workspace";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  return <Workspace key={id || "demo"} selected={id} />;
}
