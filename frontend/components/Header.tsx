"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, Map, FolderClosed, BookOpen } from "lucide-react";
import { pilot } from "@/lib/projects";
export default function Header() {
  const path = usePathname();
  return (
    <header>
      <Link className="brand" href="/" aria-label="Bull home">
        <svg width="37" height="37" viewBox="0 0 40 40" aria-hidden>
          <rect width="40" height="40" rx="12" fill="#153c30" />
          <path
            fill="#d8fa80"
            d="M6 14 20 7l14 7-14 7zM6 21l4-2 10 5 10-5 4 2-14 7zM6 28l4-2 10 5 10-5 4 2-14 7z"
          />
        </svg>
        Bull
      </Link>
      <nav>
        {(
          [
            ["/", "Workspace", Map],
            ["/saved", "My parcels", FolderClosed],
            ["/guide", "Method", BookOpen],
          ] as const
        ).map(([url, label, Icon]) => (
          <Link
            aria-current={url === path ? "page" : undefined}
            key={url}
            href={url}
          >
            <Icon />
            {label}
          </Link>
        ))}
      </nav>
      <a className="btn dark" href={pilot}>
        Feedback <ArrowUpRight />
      </a>
    </header>
  );
}
