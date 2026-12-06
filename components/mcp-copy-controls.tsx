"use client";

import { CopyTextButton } from "@/components/copy-text-button";
import type { Dictionary, Locale } from "@/lib/i18n";
import { mcpResourceUrl } from "@/lib/mcp/constants";
import { getPublicSystemPrompt } from "@/lib/mcp/public-system-prompt";

export function McpCopyControls({
  appUrl, common, locale, onPromptCopied,
}: {
  appUrl: string;
  common: Dictionary["common"];
  locale: Locale;
  onPromptCopied?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <CopyTextButton
        text={mcpResourceUrl(appUrl)}
        label={common.copyMcpUrl}
        copiedLabel={common.mcpUrlCopied}
        copyFailedLabel={common.copyFailed}
        variant="ghost"
      />
      <CopyTextButton
        text={getPublicSystemPrompt(locale)}
        label={common.copyPrompt}
        copiedLabel={common.promptCopied}
        copyFailedLabel={common.copyFailed}
        onCopied={onPromptCopied}
      />
    </div>
  );
}
