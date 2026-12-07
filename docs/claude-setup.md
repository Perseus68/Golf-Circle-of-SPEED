# Turn on "Ask Claude for coaching" (one-time setup, about 15 minutes)

The coaching button needs a small server that holds your Anthropic API key. It is a Supabase Edge Function called `swing-coach` (code in `supabase/functions/swing-coach/index.ts`). It works the same way as Court Load's `coach` function, so if you already set that up you can skip steps 1 and 2 and reuse the same Supabase project and API key.

Never paste your API key into a chat, an email, the web page, or GitHub. It goes in exactly one place: Supabase Secrets (step 3).

## 1. Anthropic API key (skip if you have one from Court Load)

1. Go to <https://console.anthropic.com> and sign in (a separate account from claude.ai).
2. **Settings > Billing**: add a little credit, for example $5. **Settings > Limits**: set a monthly spend limit, for example $10.
3. **Settings > API keys > Create key**. Copy it (starts with `sk-ant-`); it is shown once.

## 2. Supabase project (skip if you have one from Court Load)

1. <https://supabase.com> > **New project**. Free plan is fine. Wait until it is ready.

## 3. Secrets

In **Edge Functions > Secrets** make sure these exist:

- `ANTHROPIC_API_KEY`: your key (already there if Court Load uses this project).
- `COACH_PASSCODE`: a passcode you make up. Court Load's `coach` function reads the same secret, so one passcode covers both apps.

## 4. Create the `swing-coach` function

1. **Edge Functions > Deploy a new function > Via Editor**. Name it exactly `swing-coach`.
2. Delete the sample code, paste the contents of [`supabase/functions/swing-coach/index.ts`](../supabase/functions/swing-coach/index.ts), and click **Deploy function**.
3. In the function's **Details** (or **Settings**), turn **Enforce JWT Verification** off and save. The passcode protects the function instead.
4. Copy the function URL, for example `https://abcdefgh.supabase.co/functions/v1/swing-coach`.

## 5. Connect the page

1. Open the app, analyse a swing, and open **Claude connection** under the scorecard.
2. Paste the function URL, type the passcode, tap **Save**, then **Ask Claude for coaching**.

Repeat step 5 on each device; the address and passcode are saved only on that device.

## What protects your key and your bill

- The key lives only in Supabase Secrets; the page never sees it.
- The function only answers the GitHub Pages site (`https://perseus68.github.io` by default) and only with the right passcode. Hosting elsewhere: add a secret `ALLOWED_ORIGINS` with that address.
- At most 20 requests an hour per visitor, answers capped in length, and your Anthropic spend limit is the hard stop.

## Cost

The function uses Claude Opus 5.5. One swing review with four keyframes costs roughly 3 to 6 cents. To spend less, add a secret `CLAUDE_MODEL` with the value `claude-haiku-5-5`. (This setting is shared with Court Load if both functions live in the same project.)
