# Mimi — Babá Eletrônica Web (Open Source & Free)

> **Mimi** (alusão a Miguel e *mimir*) é um Progressive Web App (PWA) gratuito, open source e focado em privacidade que transforma dispositivos antigos (iPhone 11, tablet Android, Mac) em uma babá eletrônica ponto a ponto (P2P) via WebRTC.

## 1. Visão Geral e Princípios
- **Multiplataforma sem lojas:** Roda no Safari (iOS), Chrome (Android) e navegadores desktop (macOS/Windows/Linux) como PWA.
- **Privacidade por padrão:** O áudio e o vídeo trafegam diretamente entre os dispositivos via **WebRTC** (criptografia DTLS/SRTP). Nenhum servidor armazena ou reencaminha mídia.
- **Custo zero / Self-host friendly:** Na rede local (mesmo Wi-Fi), o tráfego permanece 100% na LAN.
- **Foco em dispositivos antigos:** Baixo consumo de CPU/bateria para evitar superaquecimento durante a madrugada.

## 2. Stack Tecnológica Sugerida
*(Ajuste esta seção caso altere alguma ferramenta durante o setup inicial)*
- **Frontend:** Vite + React + TypeScript + Tailwind CSS (PWA)
- **Mídia em tempo real:** WebRTC nativo (`RTCPeerConnection`, `getUserMedia`)
- **Áudio e detecção de ruído:** Web Audio API (`AudioContext` + `AnalyserNode` para cálculo de RMS/volume no lado do monitor)
- **Sinalização (Signaling):** Supabase Realtime (Broadcast + Presence efêmeros) via `SignalingAdapter` desacoplada (fallback `BroadcastChannel` local).
- **STUN/TURN:** STUN público gratuito (`stun:stun.l.google.com:19302`) para rede local/Wi-Fi. Suporte opcional a servidor TURN via variáveis de ambiente para uso fora de casa (4G/5G).
- **Licença:** `AGPL-3.0`

## 3. Modos de Operação
1. **Modo Câmera (Bebê):**
   - Cria ou entra em uma sala via código curto de 6 dígitos (000-000) ou link (topologia: 1 Câmera : até 2 Monitores simultâneos).
   - Captura vídeo e áudio com restrições térmicas para poupar hardware.
   - Ativa **Screen Wake Lock API** para impedir bloqueio de tela.
   - Possui **Modo Noturno (Overlay preto)** para não iluminar o quarto e economizar bateria.
2. **Modo Monitor (Pais):**
   - Conecta-se à mesma sala para receber vídeo e áudio.
   - Botão inicial de conexão que desbloqueia o áudio (política de autoplay dos navegadores).
   - Medidor visual de nível de áudio (VU Meter) para acompanhar ruídos mesmo com o monitor no mudo.
   - Alerta visual/sonoro configurável quando o volume ultrapassa um *threshold*.
   - Reconexão automática em caso de oscilação do Wi-Fi.

## 4. Regras Técnicas Obrigatórias (iOS Safari + Android)
Ao gerar ou refatorar código de mídia, **sempre** respeite estas regras:

- **HTTPS obrigatório:** `getUserMedia` exige contexto seguro (HTTPS ou `localhost`).
- **Tag `<video>` no iOS:** Sempre incluir `playsInline` e `autoPlay`. Sem `playsInline`, o Safari força tela cheia nativa.
- **Desbloqueio de Áudio:** O `AudioContext` e o `video.play()` com som no Monitor devem ser acionados dentro de um evento de clique/toque do usuário.
- **Constraints de Captura (Controle Térmico):** Priorizar resolução moderada e baixo framerate por padrão para não esquentar o iPhone 11:
  ```ts
  {
    video: {
      facingMode: 'environment',
      width: { ideal: 640 },
      height: { ideal: 480 },
      frameRate: { ideal: 15 },
    },
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
    },
  }
