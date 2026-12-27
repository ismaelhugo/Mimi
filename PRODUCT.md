# Product

## Platform

web

## Stack
Vite + React + TypeScript + Tailwind CSS (PWA), WebRTC nativo (`RTCPeerConnection`, `getUserMedia`), Web Audio API (`AudioContext` + `AnalyserNode`), sinalização desacoplada (Supabase Realtime / Firebase Realtime DB / Node.js WebSocket) e STUN público (`stun:stun.l.google.com:19302`) com TURN opcional via variáveis de ambiente.

## Users
Pais e cuidadores monitorando o bebê (especialmente de madrugada e durante sonecas) usando dispositivos que já possuem em casa (ex.: iPhone 11 antigo como câmera no quarto do bebê; tablet Android, celular ou Mac como monitor).

## Product Purpose
Transformar dispositivos antigos em uma babá eletrônica ponto a ponto (P2P) acessível diretamente pelo navegador (PWA), sem depender de lojas de aplicativos, assinaturas ou servidores armazenando vídeo/áudio. Sucesso significa conexão rápida via código curto de 6 dígitos (000-000) ou link, leitura imediata de som/vídeo em baixa luz e funcionamento estável e frio durante toda a madrugada.

## Positioning
100% gratuito, open source e privado por padrão: o áudio e o vídeo trafegam diretamente entre os dispositivos via WebRTC (DTLS/SRTP), permanecendo 100% na rede local (LAN) quando no mesmo Wi-Fi, com restrições térmicas pensadas especificamente para não superaquecer hardware antigo.

## Operating Context
Uso contínuo em quartos escuros durante a madrugada, muitas vezes por pais cansados com uma mão ocupada. Dois modos distintos:
- **Modo Câmera (Bebê):** sala via código de 6 dígitos (000-000) ou link (topologia: 1 Câmera : até 2 Monitores simultâneos), captura com controle térmico (640x480 @ 15fps), Screen Wake Lock API e Modo Noturno (overlay preto) para não iluminar o quarto.
- **Modo Monitor (Pais):** conexão à sala com desbloqueio explícito de áudio (política de autoplay), medidor visual de nível de áudio (VU Meter) para acompanhar ruídos mesmo no mudo, alerta visual/sonoro configurável por threshold e reconexão automática.

## Capabilities and Constraints
- Contexto seguro (HTTPS ou `localhost`) obrigatório para `getUserMedia`.
- Compatibilidade rigorosa com iOS Safari (`<video>` sempre com `playsInline` e `autoPlay`; `AudioContext` e `video.play()` acionados dentro de gesto do usuário).
- Controle térmico no Modo Câmera (resolução moderada e baixo framerate por padrão).
- Licença open source: `AGPL-3.0`.

## Brand Commitments
- Nome: **Mimi** (alusão a Miguel e *mimir*).
- Idioma principal: Português do Brasil (PT-BR).
- Símbolo preferido para evoluir: combinação de **Lua + olho** (minimalista, simpático, legível em ícone pequeno de PWA).
- Direção confirmada pelo usuário: **Acolhedor & Noturno**, evitando estética genérica de IA.

## Evidence on Hand
MVP implementado em Vite + React + TypeScript + Tailwind CSS v4 (PWA) com sinalização Supabase Realtime (Broadcast + Presence), WebRTC P2P (`1 Câmera : até 2 Monitores`), VU Meter via Web Audio API, Wake Lock com fallback e Modo Noturno OLED (`#05040A`), além de suíte de testes unitários e de UI em Vitest.

## Product Principles
- Privacidade por padrão (P2P local, zero mídia em servidor).
- Conforto noturno real (baixa emissão de luz, leitura instantânea de madrugada).
- Respeito ao hardware antigo (baixo consumo de CPU e bateria).
- Simplicidade radical no pareamento e na operação com uma mão.
