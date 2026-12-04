# BuildCore Intelligence

## Architecture

BuildCore Intelligence uses a provider-independent service boundary:

- `provider-interface.ts` defines normalized messages, completions, streaming chunks, usage metadata, setup states, and provider errors.
- `provider-factory.ts` selects the configured implementation.
- `providers/groq-provider.ts` implements Groq Chat Completions with server-side credentials.
- `provider.ts` retains compatibility exports for existing imports.
- `app/api/intelligence/route.ts` validates input, builds knowledge context, applies process-local abuse controls, and supports JSON or SSE streaming responses.
- `IntelligenceExperience.tsx` maintains temporary client-side conversation state and renders streamed assistant output.

Conversation history is session-only and is not permanently persisted by this implementation.

## Groq configuration

Set these server-side environment variables:

```text
AI_PROVIDER=groq
GROQ_API_KEY=
GROQ_MODEL=
```

`GROQ_MODEL` must be a currently available Meta Llama chat model for the configured Groq account. Groq model availability can change. The application does not silently replace unavailable or retired models.

## Model availability diagnostic

Authenticated operators can call `GET /api/intelligence/models`. The response reports the configured model's accessibility and available Meta Llama model IDs. It does not return the API key or Groq authentication payload.

A `model_not_found` response is normalized to a configuration error explaining that `GROQ_MODEL` must be updated with an available Meta Llama model.

Groq requests use:

`https://api.groq.com/openai/v1/chat/completions`

The key must never be placed in a public environment variable, browser code, logs, API responses, or tracked files.

## Local setup

1. Copy `.env.example` to `.env.local` if needed.
2. Set `GROQ_API_KEY` and `GROQ_MODEL` locally.
3. Run `npm run dev`.
4. Open `/intelligence`.

When configuration is missing or invalid, the API returns a controlled setup error and the UI displays an unavailable state.

## Streaming

The API accepts `stream: true` and returns `text/event-stream` SSE events:

- `delta`: partial response text
- `done`: completed response metadata
- `error`: normalized provider error

The existing chat UI uses SSE and supports cancellation and retry. Non-streaming mode remains available for internal/API use.

## Security and limits

- Browser messages cannot supply system roles or provider configuration.
- Conversation history is limited to 14 messages and 12,000 characters.
- Individual message input is limited by the existing validation schema.
- Output is limited to 1,200 provider tokens and 8,000 response characters.
- Requests have a 30-second provider timeout.
- Anonymous abuse controls allow 12 requests per 10 minutes per coarse forwarded IP or fallback key.
- The process-local limiter is best-effort and resets across serverless instances.
- Provider credentials are read only on the server.
- Full conversations are not logged.

## Testing

Unit tests mock provider fetch calls and do not consume paid API credits:

```text
npm test
npm run type-check
npm run lint
npm run i18n:validate
npm run build
```

## Live integration test

A live Groq request requires the real key and model in `.env.local`. Run only with operator approval:

```text
npm run dev
```

Then use `/intelligence` or send a small request to `/api/intelligence`. A live request must be reported separately from mocked test success.

## Known limitations

- No shared distributed rate limiter is installed.
- Existing chat mode is anonymous unless the application adds an authenticated route policy.
- No permanent conversation persistence is implemented.
- No Supabase setup is required for basic inference.
- Live Groq availability was not assumed and must be confirmed from the account.
