import { WeddingContentShell } from "@/modules/wedding/components/wedding-layout-shell";

export default function WeddingLayout({ children }: { children: React.ReactNode }) {
  return <WeddingContentShell>{children}</WeddingContentShell>;
}
