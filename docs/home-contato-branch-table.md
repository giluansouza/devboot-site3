# Home contact chat — branch table

Feature: the **Contato** section of the home (`/` and `/en/`) asks one thing at a time —
name → phone/WhatsApp → e-mail → message — shows a summary (**Enviar** / **Editar**) and sends
through Web3Forms. Written before the code; every row below is a test
(`node --test tests/home/` for the logic; `tests/home/browser-check.mjs`, headless Chromium with the Web3Forms request intercepted, for the page).

## Decisions the table rests on

| # | Decision | Why |
|---|---|---|
| D1 | **Phone/WhatsApp is required; e-mail is optional — unless the phone was skipped, then e-mail is required.** The visitor can always reach us with *one* channel and is never forced to give two. | The plan (`contexto-devboot-ai`, "Pedir nome e um único meio de retorno") asks for **one** return channel. The company answers on WhatsApp first. Forcing both loses leads; allowing neither makes the lead useless. |
| D2 | Limits: name 2–80 chars, e-mail ≤ 254, message 5–1500 chars. | Stops a paste of a whole document or a single letter; 1500 fits a long WhatsApp message. |
| D3 | Over-limit text is **never truncated or deleted**: the bot says how many characters there are and the limit, and the text stays in the box. | Truncating silently loses what the visitor wrote. |
| D4 | The honeypot (`botcheck`, off-screen, not focusable) filled → the chat shows the normal success line and **sends nothing**. | A bot learns nothing from a different answer. |
| D5 | Network timeout: 15 s, then the request is aborted and treated as "network". | A hung request must not leave the button disabled for ever. |
| D6 | No data is stored in the browser. State lives in memory; reload clears it. The only key the page writes is `devboot-tema` (theme button). | The privacy line promises "só para responder ao seu contato". |
| D7 | The privacy line is shown before the first question. **No link**: `/privacidade/` does not exist yet. | Brief; a link to a 404 is worse than none. |
| D8 | Every error that stops a send offers **WhatsApp** (wa.me, new tab) and **Tentar de novo**. The WhatsApp text carries what the visitor already typed. | The visitor must never lose the message because our form failed. |
| D9 | The chat is built as **flow (pure logic) + view (DOM)**: `contato-core.js` knows nothing of the page, `contato.js` only renders. | So the Devboot AI can later answer in the same box by replacing the flow, not the box. |

## Branches

Phone accepts: digits, spaces, `-`, `(`, `)`, `.`, optional leading `+`; an optional leading `55`
(country code) is dropped; then DDD (11–99) + 8 or 9 digits, the 9-digit form starting with `9`.
A number starting with `+` and **not** `+55` is taken as international: 8–15 digits.

### Name

| ID | Input | Condition | Response |
|---|---|---|---|
| N1 | `""`, spaces only | empty | stay on the step; "Preciso de um nome para saber com quem falar." |
| N2 | 1 character | too short | stay; "Esse nome ficou curto demais. Pode escrever de novo?" |
| N3 | > 80 characters | too long | stay; text kept; "Esse nome ficou longo demais (máximo de 80 letras)." |
| N4 | `  Maria   Souza ` | valid | trimmed, inner spaces collapsed → next: phone |

### Phone / WhatsApp

| ID | Input | Condition | Response |
|---|---|---|---|
| P1 | `""` | empty | stay; asks for a phone or the "Prefiro só e-mail" chip |
| P2 | `87991402037`, `(87) 99140-2037`, `87 9 9140 2037`, `+55 87 99140-2037`, `5587991402037`, `87991402037` with dots | valid BR | normalised to digits with `55` → shown as `+55 87 99140-2037` → next: e-mail |
| P3 | `8791402037` (10 digits) | valid BR landline/legacy | accepted, shown `+55 87 9140-2037` |
| P4 | `991402037` (no DDD), `123`, 12 digits that do not start with 55, DDD `00`/`01`, 11 digits whose 3rd digit is not 9 | invalid | stay; "Não reconheci esse telefone. Use o DDD, por exemplo (87) 9 0000-0000." |
| P5 | `abc`, `87 99140-2O37` (letter O) | letters | invalid, same answer as P4 |
| P6 | `+1 202 555 0100` | international | accepted as typed (digits normalised, `+` kept) |
| P7 | chip "Prefiro só e-mail" | skip | phone = none → e-mail becomes **required** |
| P8 | all digits identical (`11111111111`) | junk | invalid |

### E-mail

| ID | Input | Condition | Response |
|---|---|---|---|
| E1 | `""` | phone given | treated as skip (same as the "Pular" chip) → next: message |
| E2 | `""` | phone was skipped | stay; "Sem telefone, preciso do seu e-mail para responder." |
| E3 | `maria@`, `maria@x`, `a b@c.com`, `@c.com` | invalid | stay; "Esse e-mail não parece certo. Confira e escreva de novo." |
| E4 | ` Maria@Empresa.com.br ` | valid | trimmed (case kept) → next: message |
| E5 | > 254 characters | too long | invalid, same as E3 |

### Message

| ID | Input | Condition | Response |
|---|---|---|---|
| M1 | `""` | empty | stay; "Escreva uma mensagem para a equipe saber o que você precisa." |
| M2 | < 5 characters | too short | stay; "Conte um pouco mais, por favor." |
| M3 | 1501+ characters | too long | stay; **text kept**; "Sua mensagem tem N caracteres e o limite é 1500. Encurte e envie de novo." |
| M4 | exactly 1500 | at the limit | accepted |
| M5 | text with line breaks | valid | line breaks kept; trailing space trimmed → summary |

### Summary and editing

| ID | Input | Condition | Response |
|---|---|---|---|
| S1 | all steps answered | — | summary lists name, phone, e-mail ("não informado" if none), message; buttons **Enviar** and **Editar** |
| S2 | **Editar** | — | chips: Nome · Telefone · E-mail · Mensagem |
| S3 | pick a field, answer it validly | — | back to the **summary** (not through the later steps); the old value is pre-filled in the box |
| S4 | pick a field, answer invalidly | — | same error as the original step; stays on that field |
| S5 | edit phone to "skip" while e-mail is empty | would leave no channel | asks for the e-mail (required) before returning to the summary |
| S6 | edit e-mail to empty while phone was skipped | would leave no channel | E2 |

### Sending

| ID | Input | Condition | Response |
|---|---|---|---|
| X1 | **Enviar** | Web3Forms answers `{"success": true}` | "Recebemos seu contato." — input and buttons gone; no second send possible |
| X2 | **Enviar** | HTTP 4xx/5xx or `{"success": false}` (quota, bad key, rejected) | "O envio não passou agora." + **Tentar de novo** + **Chamar no WhatsApp**; data kept |
| X3 | **Enviar** | fetch rejects (offline, DNS, blocked) | "Parece que você está sem conexão." + same two actions; data kept |
| X4 | **Enviar** | no answer in 15 s | request aborted → same as X3 |
| X5 | **Enviar** | answer is not JSON (proxy HTML page) | same as X2 |
| X6 | **Enviar** pressed twice in the same tick / Enter + click | in flight | **one** request; the second activation is ignored |
| X7 | **Enviar** after X1 | done | ignored |
| X8 | **Tentar de novo** after X2/X3/X4 | — | exactly one new request; success → X1 |
| X9 | honeypot filled | bot | success line shown; **0 requests** |
| X10 | payload | — | `access_key`, `subject` ("Contato pelo site - {name}"), `from_name` ("Site Devboot"), `name`, `whatsapp` (`"nao informado"` if skipped), `message`, `idioma`; `email` **only if given** |
| X11 | wa.me fallback | — | `https://wa.me/5587991402037?text=` + greeting + the visitor's message (cut at 600 chars), `target=_blank rel=noopener` |

### Page

| ID | Input | Condition | Response |
|---|---|---|---|
| G1 | page load | — | the privacy line and the first question are visible; **focus is not moved**, no keyboard opens |
| G2 | no JavaScript | — | the chat stays hidden; the WhatsApp doors below it ("Prefere o WhatsApp? Escolha o assunto:") are plain links and work |
| G3 | keyboard | — | Tab reaches the input, chips and buttons in reading order; Enter answers the step (Ctrl/Cmd+Enter in the message box); every control ≥ 44 px; the box's font is 16 px (no zoom on iOS) |
| G4 | storage | — | after a full run, `localStorage`, `sessionStorage` and cookies hold nothing from the chat |
| G5 | `/en/` | — | every line comes from the English catalogue; PT and EN catalogues have the same keys |
| G6 | `prefers-reduced-motion` | — | no animation in the chat |
