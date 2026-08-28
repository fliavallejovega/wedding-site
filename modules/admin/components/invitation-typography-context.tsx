"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import {
  INVITATION_FONT_ROLE_LABELS,
  describeEffectiveFont,
  getFontsForRole,
  resolveInvitationFontFamily,
  type InvitationFontRole,
  type InvitationFontSlug,
  type InvitationTypographySettings,
} from "@/lib/fonts/invitation-font-registry";
import { InvitationFontPreview } from "@/modules/admin/components/invitation-font-preview";
import type { PresetFonts } from "@/lib/theme/presets";
import { updateInvitationTypographyAction } from "@/modules/admin/actions/invitation-typography";

type InvitationTypographyContextValue = {
  typography: InvitationTypographySettings;
  presetFonts: PresetFonts;
  isPending: boolean;
  hasUnsavedChanges: boolean;
  setRoleFont: (role: InvitationFontRole, slug: InvitationFontSlug) => void;
  saveTypography: () => void;
  getEffectiveLabel: (role: InvitationFontRole) => string;
  getEffectiveFontFamily: (role: InvitationFontRole) => string;
};

const InvitationTypographyContext = createContext<InvitationTypographyContextValue | null>(
  null
);

export function InvitationTypographyProvider({
  children,
  initialTypography,
  presetFonts,
}: {
  children: ReactNode;
  initialTypography: InvitationTypographySettings;
  presetFonts: PresetFonts;
}) {
  const [typography, setTypography] = useState(initialTypography);
  const [savedTypography, setSavedTypography] = useState(initialTypography);
  const [isPending, startTransition] = useTransition();

  const hasUnsavedChanges = useMemo(
    () =>
      typography.display !== savedTypography.display ||
      typography.serif !== savedTypography.serif ||
      typography.sans !== savedTypography.sans,
    [typography, savedTypography]
  );

  const setRoleFont = useCallback((role: InvitationFontRole, slug: InvitationFontSlug) => {
    setTypography((prev) => ({ ...prev, [role]: slug }));
  }, []);

  const saveTypography = useCallback(() => {
    const snapshot = typography;
    startTransition(async () => {
      const result = await updateInvitationTypographyAction(snapshot);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setSavedTypography(snapshot);
      toast.success("Tipografía guardada");
    });
  }, [typography]);

  const getPresetFallback = useCallback(
    (role: InvitationFontRole) =>
      role === "display"
        ? presetFonts.display
        : role === "serif"
          ? presetFonts.serif
          : presetFonts.sans,
    [presetFonts]
  );

  const getEffectiveLabel = useCallback(
    (role: InvitationFontRole) => {
      return describeEffectiveFont(typography[role], getPresetFallback(role));
    },
    [typography, getPresetFallback]
  );

  const getEffectiveFontFamily = useCallback(
    (role: InvitationFontRole) => {
      return resolveInvitationFontFamily(typography[role], getPresetFallback(role));
    },
    [typography, getPresetFallback]
  );

  const value = useMemo(
    () => ({
      typography,
      presetFonts,
      isPending,
      hasUnsavedChanges,
      setRoleFont,
      saveTypography,
      getEffectiveLabel,
      getEffectiveFontFamily,
    }),
    [
      typography,
      presetFonts,
      isPending,
      hasUnsavedChanges,
      setRoleFont,
      saveTypography,
      getEffectiveLabel,
      getEffectiveFontFamily,
    ]
  );

  return (
    <InvitationTypographyContext.Provider value={value}>
      {children}
    </InvitationTypographyContext.Provider>
  );
}

export function useInvitationTypography() {
  const ctx = useContext(InvitationTypographyContext);
  if (!ctx) {
    throw new Error("useInvitationTypography debe usarse dentro de InvitationTypographyProvider");
  }
  return ctx;
}

export function useInvitationTypographyOptional() {
  return useContext(InvitationTypographyContext);
}

export function InvitationFontRoleSelect({
  role,
  compact = false,
}: {
  role: InvitationFontRole;
  compact?: boolean;
}) {
  const { typography, isPending, setRoleFont, getEffectiveLabel } = useInvitationTypography();
  const options = getFontsForRole(role);

  return (
    <label className={compact ? "flex flex-col gap-1" : "flex flex-col gap-1.5"}>
      {!compact && (
        <span className="text-xs font-medium text-neutral-600">
          {INVITATION_FONT_ROLE_LABELS[role]}
        </span>
      )}
      <select
        value={typography[role]}
        disabled={isPending}
        onChange={(e) => setRoleFont(role, e.target.value as InvitationFontSlug)}
        className={
          compact
            ? "w-full max-w-xs rounded-md border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-700"
            : "w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-700"
        }
        aria-label={INVITATION_FONT_ROLE_LABELS[role]}
      >
        <option value="">Heredar del preset</option>
        {options.map((font) => (
          <option key={font.slug} value={font.slug}>
            {font.label}
          </option>
        ))}
      </select>
      <InvitationFontPreview role={role} compact={compact} />
    </label>
  );
}
