import type { TextSize } from "@/constants/theme";
import type { ThemeMode } from "@/data/preferences";

export const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export const TEXT_SIZE_OPTIONS: { value: TextSize; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "large", label: "Large" },
  { value: "extraLarge", label: "Extra large" },
];

/** "System colours, normal text", for the Settings list. */
export function appearanceSummary(
  theme: ThemeMode,
  textSize: TextSize,
): string {
  const colours =
    THEME_OPTIONS.find((o) => o.value === theme)?.label ?? "System";
  const size =
    TEXT_SIZE_OPTIONS.find((o) => o.value === textSize)?.label ?? "Normal";
  return `${colours} colours, ${size.toLowerCase()} text`;
}
