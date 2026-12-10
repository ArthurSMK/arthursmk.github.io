/* =====================================================================
   LISTA DE JOGOS DA HUB
   ---------------------------------------------------------------------
   Para adicionar um jogo novo, copie um dos blocos abaixo e mude:
     id        → nome da pasta do jogo (sem espaço)
     nome      → nome que aparece no card
     descricao → uma frase curta
     url       → caminho do jogo (ex: "meujogo/")
     cor       → cor principal do jogo (a "identidade" do card)
     fundo     → cor de fundo do card
     tags      → "twitch", "amigos", "solo", "diario" (filtros da HUB)
     status    → "novo", "dev" ou "" (vazio)
     destaque  → true para virar o banner grande do topo (só um por vez)
     save      → chave do localStorage do jogo (mostra "Progresso salvo")
     arte      → (opcional) HTML do desenho do card. Sem arte, o card usa
                 o "icone" (emoji) ou a "imagem" com a cor do jogo.
   ===================================================================== */
const JOGOS = [
    {
        id: 'tabuleiro',
        nome: 'O Tabuleiro',
        descricao: 'Os jogadores criam o mapa, as regras e os itens. Sobreviva até o fim.',
        url: 'tabuleiro/',
        cor: '#cba6f7',
        fundo: '#0d0d14',
        tags: ['twitch', 'amigos'],
        status: 'novo',
        novidade: 'Novo: modo Online, cada amigo joga no próprio celular',
        destaque: true,
        save: 'rpgTwitchSave',
        arte: `
            <svg class="arte-tabuleiro" viewBox="0 0 320 200" aria-hidden="true">
                <g class="linhas">
                    <line x1="40" y1="120" x2="120" y2="60"/><line x1="120" y1="60" x2="210" y2="90"/>
                    <line x1="210" y1="90" x2="280" y2="40"/><line x1="120" y1="60" x2="150" y2="160"/>
                    <line x1="150" y1="160" x2="210" y2="90"/><line x1="210" y1="90" x2="270" y2="150"/>
                    <line x1="40" y1="120" x2="150" y2="160"/>
                </g>
                <g class="nos">
                    <circle cx="40" cy="120" r="9"/><circle cx="120" cy="60" r="11"/><circle cx="210" cy="90" r="12"/>
                    <circle cx="280" cy="40" r="8"/><circle cx="150" cy="160" r="10"/><circle cx="270" cy="150" r="8"/>
                </g>
                <circle class="peao p1" cx="120" cy="60" r="5"/><circle class="peao p2" cx="210" cy="90" r="5"/>
            </svg>
            <img class="arte-logo" src="tabuleiro/Logo.png" alt="" loading="lazy">`
    },
    {
        id: 'jogodos100',
        nome: 'Jogo dos 100',
        descricao: 'Adivinhe o que 100 pessoas responderam. Um desafio novo todo dia.',
        url: 'jogodos100/',
        cor: '#ffcc00',
        fundo: '#050505',
        tags: ['solo', 'diario'],
        save: 'jogo100_saves_v2',
        arte: `
            <div class="arte-100">
                <span class="cem">100</span>
                <ol class="placar">
                    <li><b>1</b><i></i><em>38</em></li>
                    <li class="revelada"><b>2</b><i></i><em>24</em></li>
                    <li><b>3</b><i></i><em>15</em></li>
                </ol>
            </div>`
    },
    {
        id: 'smklicker',
        nome: 'SMKlicker',
        descricao: 'Amasse pãozinho com o Gatinho de Terno, contrate o servidor e gaste suas sete vidas.',
        url: 'smklicker/',
        cor: '#f2a25c',
        fundo: '#0e1428',
        tags: ['solo'],
        status: 'novo',
        novidade: 'Versão 4.0: o Gatinho de Terno chegou',
        save: 'smklicker_v4',
        arte: `
            <div class="arte-clicker">
                <img src="smklicker/img/gatinho.png" alt="" loading="lazy">
                <span class="mais m1">+1</span><span class="mais m2">🍞</span><span class="mais m3">+5</span>
            </div>`
    },
    {
        id: 'caca-erro',
        nome: 'Caça-Erro',
        descricao: 'Três respostas certas, uma errada. Ache o erro antes do tempo acabar.',
        url: 'caca-erro/',
        cor: '#fd0041',
        fundo: '#121212',
        tags: ['twitch', 'solo'],
        status: '',
        arte: `
            <div class="arte-caca">
                <span></span><span></span><span></span><span class="errada">✕</span>
            </div>`
    }
];

const FILTROS = [
    { id: 'todos', nome: 'Todos' },
    { id: 'twitch', nome: '📺 Na live' },
    { id: 'amigos', nome: '👥 Com amigos' },
    { id: 'solo', nome: '🎮 Solo' },
    { id: 'diario', nome: '📅 Diário' }
];

const NOMES_TAGS = { twitch: '📺 Twitch', amigos: '👥 Amigos', solo: '🎮 Solo', diario: '📅 Diário' };
