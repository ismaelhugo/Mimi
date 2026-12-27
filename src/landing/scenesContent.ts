import type { SceneChapter } from './types';

export const SCENE_CHAPTERS: readonly SceneChapter[] = [
  {
    index: 0,
    id: 'hero',
    navLabel: 'Início',
    eyebrow: 'Babá Eletrônica Web · P2P & Open Source',
    title: 'Mimi',
    description:
      'Transforme um celular antigo em uma babá eletrônica privada, gratuita e direto no navegador.',
    align: 'left',
  },
  {
    index: 1,
    id: 'camera',
    navLabel: 'Modo Câmera',
    eyebrow: '01 · Hora de Mimir',
    title: 'Reaproveite aquele celular parado na gaveta',
    description:
      'Deixe um aparelho antigo no quarto do bebê em Modo Câmera. O Mimi captura vídeo com controle térmico pensado para atravessar a madrugada sem esquentar nem travar.',
    align: 'left',
    highlights: [
      { label: 'Captura leve', value: '640×480 @ 15fps' },
      { label: 'Tela ativa', value: 'Wake Lock automático' },
      { label: 'Noite inteira', value: 'Baixo uso de CPU e bateria' },
    ],
  },
  {
    index: 2,
    id: 'privacy',
    navLabel: 'Privacidade P2P',
    eyebrow: '02 · Escorregador de Nuvens',
    title: 'Do quarto do bebê direto para você — sem passar pela nuvem',
    description:
      'Áudio e vídeo viajam ponto a ponto via WebRTC com criptografia DTLS/SRTP. No mesmo Wi-Fi, 100% da mídia fica dentro da sua rede local: nenhum servidor grava, vê ou reencaminha seu bebê.',
    align: 'right',
    highlights: [
      { label: 'Transporte', value: 'WebRTC P2P na LAN' },
      { label: 'Criptografia', value: 'DTLS / SRTP ponta a ponta' },
      { label: 'Servidores de mídia', value: 'Zero' },
    ],
  },
  {
    index: 3,
    id: 'monitor',
    navLabel: 'Modo Monitor',
    eyebrow: '03 · No Celular da Mãe e do Pai',
    title: 'Abra no navegador e pareie em segundos',
    description:
      'Funciona no Safari do iPhone, Chrome no Android, tablet ou Mac — sem baixar app de loja e sem criar conta. Digite o código curto de 6 dígitos e acompanhe ao vivo com até 2 monitores ao mesmo tempo.',
    align: 'left',
    highlights: [
      { label: 'Pareamento', value: 'Código 000-000 ou link' },
      { label: 'Multiplataforma', value: 'iOS · Android · Desktop' },
      { label: 'Topologia', value: '1 Câmera : até 2 Monitores' },
    ],
  },
  {
    index: 4,
    id: 'night-alert',
    navLabel: 'Madrugada & Alerta',
    eyebrow: '04 · Modo Noturno OLED & VU Meter',
    title: 'Escuro de verdade às 3h da manhã. Alerta na hora certa.',
    description:
      'Com o Modo Noturno OLED (#05040A), a tela quase não emite luz e economiza bateria. O medidor acústico (VU Meter) acompanha cada suspiro em tempo real e avisa assim que o ruído passa do seu limite.',
    align: 'right',
    highlights: [
      { label: 'Tela preta', value: 'OLED #05040A' },
      { label: 'Medidor visual', value: 'VU Meter em tempo real' },
      { label: 'Sensibilidade', value: 'Baixa · Média · Alta' },
    ],
  },
  {
    index: 5,
    id: 'open-source',
    navLabel: 'Open Source',
    eyebrow: '05 · Gratuito e Aberto',
    title: 'Feito por pais, aberto para todas as famílias',
    description:
      'Sem mensalidades, sem anúncios e sem rastreamento. O Mimi é software livre sob licença AGPL-3.0: use agora no navegador ou faça self-host como preferir.',
    align: 'center',
    highlights: [
      { label: 'Custo', value: '100% Gratuito' },
      { label: 'Licença', value: 'AGPL-3.0' },
      { label: 'Instalação', value: 'PWA direto do navegador' },
    ],
  },
] as const;
