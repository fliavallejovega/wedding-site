import { cormorant } from "@/lib/fonts/invitation-fonts";
import { getPartyModeSettings } from "@/lib/party-mode/server";
import { PartyModeToggle } from "@/modules/admin/components/party-mode-toggle";

export async function PartyModeAdminBar() {
  const { enabled, accentColor } = await getPartyModeSettings();

  return (
    <div
      className={cormorant.variable}
      style={{ "--party-accent": accentColor } as React.CSSProperties}
    >
      <PartyModeToggle initialEnabled={enabled} />
    </div>
  );
}
