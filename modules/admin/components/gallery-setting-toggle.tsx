"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { updateGallerySettingAction } from "@/modules/admin/actions/gallery";

interface GallerySettingToggleProps {
  settingKey: string;
  label: string;
  description?: string;
  checked: boolean;
  eventSlug?: string;
}

export function GallerySettingToggle({
  settingKey,
  label,
  description,
  checked,
  eventSlug,
}: GallerySettingToggleProps) {
  const [isPending, startTransition] = useTransition();

  function handleChange(value: boolean) {
    startTransition(async () => {
      const result = await updateGallerySettingAction(
        settingKey,
        value ? "true" : "false",
        eventSlug
      );
      if ("error" in result) {
        toast.error(result.error);
      } else {
        toast.success(`${label} ${value ? "enabled" : "disabled"}.`);
      }
    });
  }

  return (
    <div className="flex items-center justify-between py-3 border-b border-neutral-100 last:border-0">
      <div>
        <Label className="font-medium text-neutral-900 cursor-pointer">
          {label}
        </Label>
        {description && (
          <p className="text-xs text-neutral-500 mt-0.5">{description}</p>
        )}
      </div>
      <Switch
        checked={checked}
        onCheckedChange={handleChange}
        disabled={isPending}
      />
    </div>
  );
}
