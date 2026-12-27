<p align="center">
  <img src="./public/brand/mimi-banner.svg" alt="Mimi — Babá Eletrônica Web P2P e Open Source" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/licen%C3%A7a-AGPL--3.0-7C5CFF?style=flat-square" alt="Licença AGPL-3.0" />
  <img src="https://img.shields.io/badge/m%C3%ADdia-WebRTC%20P2P-7BA7FF?style=flat-square" alt="WebRTC P2P" />
  <img src="https://img.shields.io/badge/app-PWA%20iOS%20%26%20Android-F5A67E?style=flat-square" alt="PWA iOS e Android" />
  <img src="https://img.shields.io/badge/idioma-PT--BR-F9CE8C?style=flat-square" alt="Português do Brasil" />
</p>

---

## O que é o Mimi?

O **Mimi** é uma **babá eletrônica que roda direto no navegador** — gratuita, open source e pensada para quem quer acompanhar o sono do bebê com **privacidade total**, sem comprar hardware caro, sem instalar apps de loja e sem pagar assinatura mensal.

Você provavelmente já tem um celular ou tablet antigo parado na gaveta (como um iPhone 11 ou um Android mais simples). O Mimi transforma esse aparelho na **Câmera do quarto**, enquanto o seu celular do dia a dia ou notebook vira o **Monitor dos pais**.

### Qual problema ele resolve?

- **Babás eletrônicas dedicadas custam caro** e muitas vezes têm tela ruim, alcance limitado ou bateria fraca.
- **Aplicativos comerciais** costumam exigir conta, cobrar mensalidade ou **enviar o vídeo do quarto do seu bebê para servidores na nuvem**.
- **Celulares antigos esquentam e descarregam rápido** quando usados com apps pesados de chamada de vídeo durante a madrugada inteira.

O Mimi resolve isso com uma proposta simples: **vídeo e áudio direto entre os seus aparelhos**, dentro do seu próprio Wi-Fi, com interface escura confortável às 3h da manhã e modo econômico para não aquecer o celular.

---

## Como usar em 3 passos

1. **No aparelho do quarto:** abra o Mimi, toque em **Modo Câmera (Bebê)** e posicione o celular apontado para o berço. Ele gera um código curto de **6 dígitos** (ex.: `482-193`).
2. **No seu aparelho:** abra o Mimi, digite os **6 dígitos** e toque em **Conectar à Sala**. Pronto — vídeo e som ao vivo aparecem na hora.
3. **Na hora de dormir:** ative o **Modo Noturno (Tela Preta)**. A tela cai para preto puro (`#05040A`) para não iluminar o quarto e economizar bateria.

---

## Pensado para a madrugada

- **Privacidade real:** áudio e vídeo não passam nem ficam gravados em nenhum servidor — vão direto de um aparelho para o outro.
- **Sem loja de aplicativos:** funciona como **PWA** no Safari (iPhone), Chrome (Android) e navegadores desktop. Basta *Adicionar à Tela de Início*.
- **Tela preta inteligente (Modo Noturno OLED):** se o bebê chorar acima do limite escolhido (`Baixa`, `Média` ou `Alta`), ou se o sinal da câmera cair por mais de 30 segundos, o monitor **acende sozinho** e emite um alerta suave.
- **Medidor visual de som (VU Meter):** mesmo se você deixar o monitor no mudo, o arco visual continua mostrando o nível de ruído do quarto em tempo real.
- **Até 2 monitores ao mesmo tempo:** pai e mãe (ou celular + notebook) podem acompanhar juntos sem sobrecarregar a câmera.
- **Cuidado com aparelhos antigos:** captura otimizada em `640×480 @ 15fps` para manter o aparelho frio e economizar bateria durante toda a noite.
- **Reconexão automática:** se o Wi-Fi oscilar de madrugada, o monitor tenta reconectar sozinho sem exigir digitar o código novamente.

---

## Arquitetura & Detalhes Técnicos

Abaixo está o fluxo de conexão entre os dispositivos. O **Supabase Realtime** é usado **exclusivamente** para a sinalização efêmera inicial (troca de `offer`, `answer` e candidatos ICE em memória — **nenhuma tabela no banco Postgres** e **nenhuma mídia** trafegam pelo servidor).

```mermaid
flowchart LR
    Cam["Câmera (Bebê)<br/>640×480 @ 15fps · Wake Lock"]
    Sig["Supabase Realtime<br/>(Broadcast + Presence efêmeros)"]
    Mon1["Monitor 1 (Pais)<br/>VU Meter · OLED Auto-wake"]
    Mon2["Monitor 2 (Opcional)<br/>Teto térmico: 2 monitores"]

    Cam <-->|"Handshake SDP / ICE"| Sig
    Sig <-->|"Handshake SDP / ICE"| Mon1
    Sig <-->|"Handshake SDP / ICE"| Mon2

    Cam <-->|"WebRTC P2P (DTLS/SRTP + DataChannel)"| Mon1
    Cam <-->|"WebRTC P2P (DTLS/SRTP + DataChannel)"| Mon2
```

### Stack Tecnológica

- **Frontend / PWA:** Vite 6, React 19, TypeScript (strict), Tailwind CSS v4, `@fontsource-variable/nunito`, `lucide-react`, `vite-plugin-pwa`.
- **Mídia em tempo real:** WebRTC nativo (`RTCPeerConnection`, `getUserMedia`, `RTCDataChannel`).
- **Áudio e detecção de ruído:** Web Audio API (`AudioContext`, `AnalyserNode`, `GainNode`, `OscillatorNode`).
- **Sinalização:** Supabase Realtime (`Broadcast` + `Presence`) atrás da interface `SignalingAdapter` desacoplada, com fallback local para desenvolvimento (`BroadcastChannel` + relay WebSocket no Vite dev server).
- **Testes:** Vitest + Testing Library + jsdom.
- **Deploy:** Cloudflare Workers Static Assets / Pages (`wrangler.jsonc`).

### Decisões Arquiteturais (D1–D6)

| ID | Área | Decisão |
| --- | --- | --- |
| **D1** | Sinalização | `Supabase Realtime` efêmero via `SignalingAdapter` desacoplada (zero escrita em banco). Fallback automático em dev local. |
| **D2** | Topologia | Mesh P2P **`1 Câmera : até 2 Monitores`** (`MAX_MONITORS = 2`), compartilhando um único `MediaStream` + canal `mimi-telemetry`. |
| **D3** | Segurança | Código de **6 dígitos (`000-000`)**, anti-colisão via Presence, janela inicial de pareamento de **5 minutos** (reabrível pela Câmera) e `reconnectToken` com TTL de **12 horas** (incluindo substituição de slot zumbi em reconexão `2/2`). |
| **D4** | Rede (STUN/TURN) | STUN público gratuito (`google` + `cloudflare`) mantendo 100% do tráfego na LAN no mesmo Wi-Fi. Suporte opcional a **TURN** via `.env` para uso em 4G/5G e telemetria real (`lan \| relay \| unknown` + `rttMs`) via `getStats()`. |
| **D5** | iOS Safari + Android | HTTPS obrigatório (`@vitejs/plugin-basic-ssl` no dev), `<video playsInline autoPlay>`, `640×480 @ 15fps`, `Screen Wake Lock` com fallback *NoSleep* (`1×1` MP4 silencioso), `AudioEngine` singleton compatível com WebKit (`AnalyserNode → GainNode(0) → destination`, tratamento de estado `'interrupted'`), backoff `1s/2s/4s/8s` + watchdog `>30s` e OLED `#05040A` com *auto-wake*. |
| **D6** | Hospedagem & Licença | Build estático na Cloudflare (`wrangler.jsonc`, SPA fallback nativo) sob licença **`AGPL-3.0`**. |

### Regras Obrigatórias para iOS Safari

- Todas as tags `<video>` usam `playsInline` e `autoPlay` (sem `playsInline`, o Safari força player em tela cheia).
- O `AudioContext` é criado/retomado dentro de gesto do usuário (botão **Conectar à Sala** ou banner **Ativar som e alertas** ao abrir via link `?room=000000`).
- O áudio da câmera é analisado pelo grafo `MediaStreamAudioSourceNode → AnalyserNode → GainNode(0) → destination`, garantindo leitura contínua do **VU Meter** no WebKit mesmo com o alto-falante mutado.
- Os alertas sonoros (`cry` e `signal-lost`) são sintetizados com `OscillatorNode`, sem depender de downloads de arquivos de áudio.

---

## Como Rodar Localmente (HTTPS na LAN)

### Pré-requisitos
- Node.js 20+ e `npm`
- Dispositivos na mesma rede Wi-Fi

### Passo a passo
```bash
npm install
npm run dev
```

O servidor sobe com HTTPS local autoassinado (obrigatório para `getUserMedia` no Safari/Chrome):
1. Descubra o IP da sua máquina na LAN (ex.: `192.168.1.42`).
2. Abra `https://<IP-LAN>:5173` no **iPhone (Safari)** e no **Android (Chrome)**.
3. Aceite o aviso de certificado autoassinado apenas em ambiente de desenvolvimento local.

### Scripts úteis
```bash
npm test       # Executa os testes unitários e de UI (Vitest)
npm run build  # Verifica TypeScript (tsc --noEmit) e gera dist/
npm run preview
```

---

## Variáveis de Ambiente

Copie `.env.example` para `.env.local` e preencha apenas o que precisar:

```bash
cp .env.example .env.local
```

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Produção | URL raiz do projeto Supabase (`https://xxx.supabase.co`, sem `/rest/v1/`) para sinalização Realtime. Sem ela, o dev local usa `BroadcastChannel` + relay WebSocket do Vite. |
| `VITE_SUPABASE_ANON_KEY` | Produção | Chave pública (`anon` / `publishable`) do Supabase. |
| `VITE_TURN_URLS` | Não | URL(s) do servidor TURN opcional para uso fora do Wi-Fi (4G/5G em self-host). |
| `VITE_TURN_USERNAME` | Não | Usuário do servidor TURN. |
| `VITE_TURN_CREDENTIAL` | Não | Credencial/senha do servidor TURN. |

---

## Deploy Gratuito na Cloudflare (Workers Static Assets / Pages)

O projeto gera uma SPA estática com fallback de rotas configurado em [wrangler.jsonc](./wrangler.jsonc) (`"not_found_handling": "single-page-application"`) e manifesto PWA (`dist/manifest.webmanifest`).

1. Conecte o repositório no painel da **Cloudflare** (**Workers & Pages**).
2. Configure o build:
   - **Build command:** `npm run build`
   - **Deploy command (Workers):** `npx wrangler deploy` *(ou Output directory `dist` no Pages)*
3. Adicione as variáveis de ambiente (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e, se usar TURN, `VITE_TURN_*`) nas configurações de build.
4. Para usar um subdomínio próprio (ex.: `mimi.<seu-dominio>`):
   - Acesse **Domínios** / **Custom domains** no projeto da Cloudflare.
   - Adicione `mimi.<seu-dominio>` e confirme o registro DNS criado automaticamente pela Cloudflare.

---

## Checklist de Validação Física (iOS Safari + Android Chrome)

Use este roteiro em um **iPhone (Safari)** e um **Android (Chrome)** antes de confiar no setup para a madrugada:

- [ ] **Vídeo inline no iOS (`<video playsInline>`):** confirmar que o vídeo permanece embutido na tela, sem abrir o player fullscreen nativo.
- [ ] **Safe Area (Dynamic Island / Home Indicator):** confirmar que o cabeçalho e os controles não ficam atrás do entalhe ou da barra inferior.
- [ ] **Desbloqueio de áudio:** entrar digitando os 6 dígitos (**Conectar à Sala**) e também abrir via link direto `?room=000000` (banner **Ativar som e alertas**).
- [ ] **VU Meter no mudo:** silenciar o áudio do Monitor e confirmar que o arco continua medindo dB em tempo real.
- [ ] **Modo Noturno OLED (`#05040A`) + *auto-wake*:** ativar na Câmera e no Monitor; simular ruído alto sustentado e confirmar que o Monitor acende automaticamente com alerta.
- [ ] **Queda de Wi-Fi (>30s) e reconexão:** desligar o Wi-Fi da Câmera por >30s, confirmar o alerta de sinal perdido no Monitor e, ao religar, confirmar a reconexão automática via `reconnectToken`.

---

## Licença

Distribuído sob a licença **GNU Affero General Public License v3.0 (`AGPL-3.0`)**. Consulte [LICENSE](./LICENSE) para o texto legal completo.
