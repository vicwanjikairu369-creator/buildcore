# BuildCore Intelligence

BuildCore Intelligence is a public, early-stage assistant at `/intelligence`.
It uses approved repository knowledge to explain the eight BuildCore divisions,
organise project ideas, create project-brief and service-enquiry drafts, and
suggest potentially relevant divisions through deterministic keyword matching.
Recommendations are not directory searches and do not confirm provider
availability.

## Architecture

1. `app/(public)/intelligence/page.tsx` renders the feature in the existing
   public header/footer shell.
2. `components/intelligence/IntelligenceExperience.tsx` manages temporary
   browser conversation state and calls the same-origin API route.
3. `app/api/intelligence/route.ts` validates bounded user/assistant history,
   builds relevant context from `features/intelligence/knowledge.ts`, and
   requests a completion from the server-only provider adapter.
4. `features/intelligence/provider.ts` sends a non-streaming Chat Completions
   request to the configured endpoint. The request shape follows the
   provider-documented `POST /v1/chat/completions` contract (for example,
   [Together AI's API reference](https://docs.together.ai/reference/chat-completions-1)).
   The configured endpoint and model are explicit; no provider is contacted by
   default, and no OpenAI model or SDK is used.
5. Provider output is validated before it is returned. Markdown is rendered
   from text using React elements; raw HTML is never injected.

The UI, provider request, and conversation require no Supabase configuration.
Conversation state is not persisted. An enquiry draft is a local preview only;
the interface does not submit enquiries.

## Provider setup

Configure these server-side environment variables (for example in the
deployment environment or a local `.env.local` file). Do not use a
`NEXT_PUBLIC_` prefix, commit credentials, or send keys to the browser:

- `BUILDCORE_LLM_CHAT_COMPLETIONS_URL` — the provider's documented
  Chat-Completions endpoint URL (HTTPS, or localhost HTTP for local development).
- `BUILDCORE_LLM_MODEL` — the provider's currently supported Meta Llama model
  identifier; the app rejects identifiers that do not contain `llama`.
- `BUILDCORE_LLM_API_KEY` — secret bearer key issued by the selected provider.

The provider must support the documented `model`, `messages`,
`temperature`, `max_tokens`, and `stream: false` request fields and return
`choices[0].message.content`. Verify current Llama model availability and the
endpoint format with the provider before configuring it; model catalogs change.
No provider credentials are included in this repository. When any setting is
missing or invalid, the page displays that AI is unavailable and the API does
not pretend to generate an answer.

## Local development and checks

```sh
npm run dev
npm run type-check
npm test
npm run lint -- app/api/intelligence/route.ts components/intelligence features/intelligence
```

Rate limiting is not configured in the application today. Before exposing a
configured paid inference endpoint to production traffic, add an established
shared rate limiter at the API boundary and set provider-side usage limits.

## Current boundaries and follow-up

- The assistant only uses repository-owned knowledge and user-provided context;
  it does not fetch external sources.
- Keyword recommendations explain which terms matched; they are not AI claims
  about professional fit, current listings, or availability.
- Generated project briefs and enquiry drafts must be reviewed by the user.
- The model must not make binding legal, engineering, financial, or safety
  decisions; qualified review remains necessary.
- Temporary conversation state is cleared on refresh and is not saved.
- Requests are bounded to 24 KB, at most 14 messages, and 12,000 history
  characters; user inputs are limited to 3,000 characters and provider output
  to 8,000 characters.
- Future Supabase integration may add verified directory retrieval and
  authorised enquiry submission, but neither is part of this version.
