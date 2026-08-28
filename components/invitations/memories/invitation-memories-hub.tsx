import "@/app/styles/hub.css";
import "@/app/styles/hub-extras.css";
import { InvitationShell } from "@/components/invitations/invitation-shell";
import { MemGuestHub } from "./mem-guest-hub";
import { HubFontReset } from "./hub-font-reset";
import type { GuestHubData } from "@/modules/guest/queries/guest-hub";

export function InvitationMemoriesHub(props: GuestHubData) {
  return (
    <InvitationShell content={props.content} theme={props.theme} audioEnabled={false}>
      <HubFontReset />
      <div
        className="mx-auto w-full overflow-hidden"
        data-party-mode={props.isPartyMode ? "true" : undefined}
        style={{ backgroundColor: "var(--surface)", boxShadow: "0 12px 60px rgba(60,55,40,0.16)" }}
      >
        <MemGuestHub {...props} />
      </div>
    </InvitationShell>
  );
}
