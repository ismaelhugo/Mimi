# Mimi — Babá Eletrônica Web (P2P & Open Source)

> **Mimi** é um Progressive Web App (PWA) gratuito, open source (`AGPL-3.0`) e focado em privacidade que transforma dispositivos antigos (iPhone 11, tablet Android, Mac) em uma babá eletrônica ponto a ponto (P2P) via **WebRTC**.

- **Multiplataforma sem lojas:** roda no Safari (iOS), Chrome (Android) e navegadores desktop (macOS/Windows/Linux) como PWA instalável.
- **Privacidade por padrão:** áudio e vídeo trafegam diretamente entre os dispositivos via **WebRTC** (criptografia DTLS/SRTP). Nenhum servidor armazena ou reencaminha mídia.
- **Foco térmico em hardware antigo:** captura configurada em `640x480 @ 15fps` por padrão para evitar superaquecimento e poupar bateria durante a madrugada.
- **100% em Português do Brasil (PT-BR).**

---

## Arquitetura Resumida (D1–D6)

- **D1 — Sinalização efêmera desacoplada:** `Supabase Realtime` (`Broadcast` + `Presence`) por trás da interface `SignalingAdapter`. Sem credenciais de Supabase, o app faz fallback automático para `BroadcastChannel` local (útil para desenvolvimento entre abas no mesmo navegador).
- **D2 — Topologia `1 Câmera : até 2 Monitores`:** mesh P2P gerenciado pela Câmera com teto térmico `MAX_MONITORS = 2` e telemetria via `RTCDataChannel` (`mimi-telemetry`).
- **D3 — Pareamento seguro:** código curto de **6 dígitos (`000-000`)** ou link direto `?room=000000`, com janela de pareamento inicial de **5 minutos** (reabrível pela Câmera) e `reconnectToken` persistido com TTL de **12 horas**.
- **D4 — Conectividade LAN/WAN:** STUN público gratuito (`stun:stun.l.google.com:19302`) para rede local/Wi-Fi e suporte opcional a servidor **TURN** via variáveis de ambiente para uso fora de casa (4G/5G), com diagnóstico de rota (`lan | relay | unknown`) e `rttMs` via `getStats()`.
- **D5 — Resiliência noturna (iOS Safari + Android):**
  - HTTPS obrigatório via `@vitejs/plugin-basic-ssl` no dev local.
  - **Screen Wake Lock API** com fallback *NoSleep* (vídeo `1x1` silencioso) e reativação em `visibilitychange`.
  - **AudioEngine** singleton (`AnalyserNode -> GainNode(0) -> destination`) para leitura contínua do **VU Meter** mesmo com o monitor no mudo e desbloqueio seguro no WebKit em gesto do usuário.
  - **Watchdog >30s** e reconexão automática com backoff exponencial (`1s/2s/4s/8s`).
  - **Modo Noturno OLED (`#05040A`)** na Câmera e no Monitor, com *auto-wake* ao detectar ruído alto sustentado.
- **D6 — Deploy gratuito & licença:** SPA estática pronta para **Cloudflare Pages** sob licença **`AGPL-3.0`**.

---

## Como Rodar Localmente (HTTPS na LAN)

### Pré-requisitos
- Node.js 20+ e `npm`
- Dispositivos conectados à mesma rede Wi-Fi (para testar câmera e monitor reais)

### Passo a passo
```bash
npm install
npm run dev
```

O servidor sobe com HTTPS local autoassinado (obrigatório para `getUserMedia` no Safari/Chrome):
1. Descubra o IP da sua máquina na LAN (ex.: `192.168.1.42`).
2. Abra `https://<IP-LAN>:5173` no **iPhone 11 (Safari)** e no **Android (Chrome)**.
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
| `VITE_SUPABASE_URL` | Não (dev local) | URL do projeto Supabase para sinalização Realtime entre dispositivos diferentes. Sem ela, usa `BroadcastChannel` local. |
| `VITE_SUPABASE_ANON_KEY` | Não (dev local) | Chave pública (`anon`) do Supabase. |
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

Use este roteiro em um **iPhone 11 (Safari)** e um **Android (Chrome)** antes de confiar no setup para a madrugada:

- [ ] **Vídeo inline no iOS (`<video playsInline>`):** confirmar que o vídeo da Câmera e do Monitor permanece embutido na tela, sem abrir o player fullscreen nativo do Safari.
- [ ] **Desbloqueio de áudio (gesto do usuário):**
  - [ ] Entrar digitando o código de 6 dígitos e tocando em **"Conectar à Sala"** — áudio e alertas devem funcionar normalmente.
  - [ ] Abrir diretamente via link `?room=000000` e confirmar que o banner **"Ativar som e alertas"** desbloqueia o áudio ao tocar.
- [ ] **VU Meter com monitor no mudo:** silenciar o áudio do Monitor e confirmar que o arco do **VU Meter** continua medindo dB em tempo real.
- [ ] **Modo Noturno OLED (`#05040A`) + *auto-wake*:**
  - [ ] Ativar o **Modo Noturno** na Câmera e confirmar tela `#05040A` sem fechar o stream.
  - [ ] Ativar o **Modo Noturno** no Monitor, simular um ruído alto sustentado e confirmar o *auto-wake* (tela acende automaticamente com o alerta).
- [ ] **Queda de Wi-Fi (>30s) e reconexão automática:** desligar o Wi-Fi da Câmera por mais de 30 segundos, confirmar o disparo do alerta de sinal perdido no Monitor e, ao religar o Wi-Fi, confirmar a reconexão automática usando o `reconnectToken`.

---

## Licença

Distribuído sob a licença **GNU Affero General Public License v3.0 (`AGPL-3.0`)**. Consulte o arquivo [LICENSE](./LICENSE) para o texto legal completo.
