import { FormatIcu } from "@tolgee/format-icu";
import { Tolgee } from "@tolgee/svelte";
import de from "#lib/i18n/de.json";
import en from "#lib/i18n/en.json";
import { PUBLIC_TOLGEE_API_KEY, PUBLIC_TOLGEE_API_URL } from "$app/env/public";

export const tolgee = Tolgee()
	.use(FormatIcu())
	.init({
		language: "de",
		apiUrl: PUBLIC_TOLGEE_API_URL || "https://app.tolgee.io",
		apiKey: PUBLIC_TOLGEE_API_KEY || "",
		staticData: { de, en },
	});
