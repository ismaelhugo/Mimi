# Mimi — Design System (`DESIGN.md`)

> Identidade visual oficial do **Mimi** (Babá Eletrônica Web P2P, open source e privada), baseada nas referências de sono noturno acolhedor: índigo crepuscular, lilás suave, acentos quentes de amanhecer (pêssego/dourado) e componentes orgânicos arredondados.

---

## 1. Direção Visual & Personalidade
- **Conceito:** *Noite Acolhedora & Serena* — a sensação de um quarto calmo à meia-luz, lúdico na medida certa (amigável, nunca infantilizado em excesso) e confortável para pais cansados às 3h da manhã.
- **Marca / Ícone:** **Lua crescente + olhinho fechado** (minimalista, simpático, legível em 48×48px como ícone de PWA).
- **Regra de Ouro (Modo Noturno Real):** a interface principal usa índigo noturno profundo; quando o **Modo Noturno (Overlay)** é ativado na Câmera ou Monitor, a tela cai para preto OLED puro (`#05040A`) com brilho mínimo para não iluminar o quarto e poupar bateria.

---

## 2. Paleta de Cores (Tokens)

### Superfícies & Fundos
| Token | Hex | Uso |
| :--- | :--- | :--- |
| `--bg-deep` | `#120D29` | Fundo principal (topo do gradiente noturno) |
| `--bg-mid` | `#1C153D` | Fundo base das telas |
| `--bg-surface` | `#261E4F` | Cards elevados e containers de controle |
| `--bg-surface-soft` | `rgba(60, 49, 114, 0.45)` | Cards secundários e pílulas translúcidas |
| `--bg-oled` | `#05040A` | Modo Noturno (Overlay preto para economia de bateria/luz) |
| `--border-subtle` | `rgba(184, 174, 230, 0.14)` | Bordas suaves de cards e divisórias |

### Acentos & Estados
| Token | Hex | Uso |
| :--- | :--- | :--- |
| `--accent-lavender` | `#7C5CFF` | Ação primária, pílula ativa, botão central (Play/Áudio) |
| `--accent-lavender-soft` | `#EDE9FF` | Botões circulares leves (voltar/info) e ícones de alto contraste |
| `--accent-peach` | `#F5A67E` | Acento quente de conforto, início do arco de áudio/sono |
| `--accent-gold` | `#F9CE8C` | Brilho suave de lua/estrelas, pico do gradiente quente |
| `--accent-rose` | `#E85D88` | Alerta de ruído/choro (threshold ultrapassado) |
| `--status-calm` | `#7BA7FF` | Estado estável / P2P conectado na LAN |

### Tipografia (Cores)
| Token | Hex | Uso |
| :--- | :--- | :--- |
| `--text-primary` | `#F8F7FC` | Títulos, valores principais, labels ativos |
| `--text-secondary` | `#B3ACD1` | Subtítulos, metadados (fps, latência, bateria) |
| `--text-muted` | `#7B73A0` | Dicas discretas e labels inativos |

### Gradientes Assinatura
- **Fundo Noturno:** `linear-gradient(180deg, #120D29 0%, #1E1742 60%, #241D52 100%)`
- **Arco / VU Meter Quente:** `linear-gradient(90deg, #7C5CFF 0%, #F5A67E 55%, #F9CE8C 100%)`
- **Alerta de Ruído:** `linear-gradient(90deg, #F5A67E 0%, #E85D88 100%)`

---

## 3. Tipografia
- **Display & UI:** `Nunito` (ou `Quicksand` como alternativa) — geométrica arredondada, acolhedora e muito legível em tamanhos pequenos no celular.
  - **Títulos de tela:** `24px–28px`, peso `700`, `letter-spacing: -0.02em`.
  - **Títulos de card:** `16px–18px`, peso `700`.
  - **Corpo / Controles:** `14px–15px`, peso `600`.
  - **Labels / Micro-status:** `11px–12px`, peso `600`, `letter-spacing: 0.04em`.
- **Números & Códigos (Sala 4 dígitos, dB, relógio):** `font-variant-numeric: tabular-nums` (sempre alinhados, sem pular ao atualizar).

---

## 4. Formas, Espaçamento & Elevação
- **Cantos arredondados:**
  - Cards principais e container de vídeo: `24px` (`rounded-3xl`)
  - Botões secundários / inputs: `16px` (`rounded-2xl`)
  - Pílulas de seleção, badges e botões de mídia: `9999px` (`rounded-full`)
- **Respiro:** padding interno generoso nos cards (`18px–20px`), espaçamento vertical consistente (`16px–20px`) para toque confortável com uma mão no escuro.
- **Alvos de toque:** mínimo `48×48px` em todos os controles principais (Áudio, Modo Noturno, Alerta, Pareamento).

---

## 5. Componentes-Chave do Mimi
1. **Header Calmo:** logo **Mimi** (ícone Lua + olho) + badge da sala (`#4821`) + botão circular de configurações/info em `--accent-lavender-soft` ou superfície translúcida.
2. **Player de Vídeo (Modo Monitor):** container `rounded-3xl` com overlay mínimo (status `P2P Local`, relógio e indicador de bateria/temperatura discretos).
3. **Medidor Acústico (VU Meter):** arco semicircular ou barra orgânica arredondada usando o gradiente `--accent-lavender` → `--accent-peach` → `--accent-gold`, mudando para `--accent-rose` quando o volume ultrapassa o *threshold* configurado.
4. **Controles de Mídia:** botão circular central de destaque (`--accent-lavender`, `64×64px`) para ativar/silenciar áudio (desbloqueio de autoplay no iOS), ladeado por controles circulares suaves (`Modo Noturno`, `Sensibilidade`).
5. **Seletor em Pílulas (Segmented Pill):** igual à referência de timer (`15 · 30 · 60 min`), reutilizado no Mimi para escolher sensibilidade do alerta (`Baixa · Média · Alta`) ou alternar entre `Câmera` e `Monitor`.
6. **Fundo Estrelado Discreto:** 6 a 10 micro-estrelas em `opacity: 0.25–0.45` apenas nas telas de entrada/pareamento (nunca poluindo o vídeo ao vivo).
