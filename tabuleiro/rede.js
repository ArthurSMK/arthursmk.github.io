'use strict';

// ==========================================================
// MODO ONLINE (WebRTC via PeerJS)
// O anfitrião é a "fonte da verdade": guarda o estado do jogo e valida
// tudo. Os convidados recebem o estado e só mandam PEDIDOS de ação.
// ==========================================================
const PREFIXO_SALA = 'otabuleiro-arthursmk-v1-';
const LETRAS_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CONFIG_ICE = {
    iceServers: [
        { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
        { urls: 'stun:global.stun.twilio.com:3478' },
        { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' }
    ]
};

const Rede = {
    papel: null,            // null | 'host' | 'cliente'
    peer: null, codigo: null, meuNome: null, token: null,
    conexoes: new Map(),    // (anfitrião) nome em minúsculas -> conexão
    conn: null,             // (convidado) conexão com o anfitrião
    aceito: false, saindo: false, reconectando: null, tentativasId: 0,
    timerEnvio: null, ultimoChat: new Map(), ultimaVezMinha: false, boasVindas: false, intervaloSorteio: null,

    broadcast(msg) { if (this.papel === 'host') this.conexoes.forEach(c => enviarPara(c, msg)); },
    agendarEstado() {
        if (this.papel !== 'host' || this.conexoes.size === 0) return;
        clearTimeout(this.timerEnvio);
        this.timerEnvio = setTimeout(() => this.broadcast(montarEstado()), 80);
    },
    enviarTimer() { if (this.papel === 'host' && this.conexoes.size) this.broadcast({ t: 'timer', ...dadosTimer() }); },
    enviarAcao(acao) {
        if (this.papel !== 'cliente') return;
        if (!this.conn || !this.conn.open) { toast('Sem conexão com a sala...', 'erro'); return; }
        this.conn.send({ t: 'acao', ...acao });
    },
    expulsar(nome) {
        const chave = nome.toLowerCase(), c = this.conexoes.get(chave);
        if (!c) return;
        this.conexoes.delete(chave);
        enviarPara(c, { t: 'expulso' });
        setTimeout(() => { try { c.close(); } catch (e) { } }, 300);
    },
    sair() {
        this.saindo = true; clearTimeout(this.reconectando);
        try { if (this.conn) this.conn.close(); this.conexoes.forEach(c => c.close()); if (this.peer) this.peer.destroy(); } catch (e) { }
        this.papel = null;
    }
};

function enviarPara(c, msg) { try { if (c && c.open) c.send(msg); } catch (e) { console.warn('Falha ao enviar', e); } }
function gerarCodigo() { let c = ''; for (let i = 0; i < 5; i++) c += LETRAS_CODIGO[Math.floor(Math.random() * LETRAS_CODIGO.length)]; return c; }
function linkDaSala(codigo) { return `${location.origin}${location.pathname}?sala=${codigo}`; }
function dadosTimer() { return { restante: timer.restante, total: timer.total || configPartida.tempoTurno, pausado: timer.pausado, esgotado: timer.esgotado }; }
function ehToque() { return window.matchMedia('(pointer: coarse)').matches; }

// ==========================================================
// ANFITRIÃO
// ==========================================================
function hospedarSala(codigoFixo) {
    return new Promise((resolve, reject) => {
        if (typeof Peer === 'undefined') { setStatusSala('erro', '❌ Não deu para carregar o modo online. Confira a internet.'); reject(new Error('sem peerjs')); return; }
        Rede.papel = 'host'; Rede.saindo = false;
        const codigo = codigoFixo || gerarCodigo();
        Rede.codigo = codigo;
        if (Rede.peer) { try { Rede.peer.destroy(); } catch (e) { } }
        setStatusSala('conectando');
        const peer = new Peer(PREFIXO_SALA + codigo, { config: CONFIG_ICE, debug: 0 });
        Rede.peer = peer;
        peer.on('open', () => { Rede.tentativasId = 0; setStatusSala('ok'); resolve(codigo); });
        peer.on('connection', conn => prepararConexaoHost(conn));
        peer.on('disconnected', () => {
            if (Rede.saindo || peer.destroyed) return;
            setStatusSala('caiu');
            setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000);
        });
        peer.on('error', err => {
            if (err.type === 'unavailable-id') {
                Rede.tentativasId++;
                if (!codigoFixo) { hospedarSala().then(resolve, reject); return; }
                // Página recarregada: o servidor ainda segura o código antigo por alguns segundos
                if (Rede.saindo) return;
                setStatusSala('conectando', `⏳ Reabrindo a sala ${codigoFixo}... (pode levar até 1 minuto)`);
                if (Rede.tentativasId === 4) toast(`⏳ Ainda reabrindo a sala ${codigoFixo}. O servidor libera o código em até 1 minuto — não precisa fazer nada.`, 'info');
                setTimeout(() => { if (!Rede.saindo && Rede.papel === 'host') hospedarSala(codigoFixo).then(resolve, reject); }, 3000);
                return;
            }
            if (err.type === 'peer-unavailable') return;
            console.warn('PeerJS (anfitrião):', err.type);
            if (!peer.open) setStatusSala('erro');
            if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type))
                setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 3000);
        });
    });
}

function prepararConexaoHost(conn) {
    conn.on('data', msg => { if (msg && typeof msg === 'object') tratarMsgHost(conn, msg); });
    conn.on('close', () => conexaoCaiu(conn));
    conn.on('error', () => conexaoCaiu(conn));
    setTimeout(() => { if (!conn.nomeJogador && conn.open) conn.close(); }, 15000); // quem não se apresenta é desligado
}

function tratarMsgHost(conn, msg) {
    if (msg.t === 'ola') return receberJogador(conn, msg);
    if (!conn.nomeJogador) return;
    if (msg.t === 'acao') executarAcaoRemota(conn, msg);
    else if (msg.t === 'chat') {
        const agora = Date.now(), ultimo = Rede.ultimoChat.get(conn.nomeJogador) || 0;
        if (agora - ultimo < 800) return; // anti-spam
        Rede.ultimoChat.set(conn.nomeJogador, agora);
        const texto = String(msg.texto || '').trim().slice(0, 200);
        if (texto) distribuirChat(conn.nomeJogador, texto);
    }
}

function recusar(conn, motivo) { enviarPara(conn, { t: 'recusado', motivo }); setTimeout(() => { try { conn.close(); } catch (e) { } }, 500); }

function receberJogador(conn, msg) {
    const nome = String(msg.nome || '').trim().replace(/\s+/g, ' ').slice(0, 25);
    const token = String(msg.token || '').slice(0, 40);
    if (!nome) return recusar(conn, 'Digite um nome.');
    const chave = nome.toLowerCase();
    const existente = jogadores.find(j => j.nome.toLowerCase() === chave);

    if (existente) {
        // Reconexão: mesmo nome + mesmo aparelho (token)
        if (!existente.remoto || (existente.token && existente.token !== token)) return recusar(conn, 'Já tem alguém com esse nome na sala.');
        const antiga = Rede.conexoes.get(chave);
        if (antiga && antiga !== conn) { antiga.nomeJogador = null; try { antiga.close(); } catch (e) { } }
        conn.nomeJogador = existente.nome; Rede.conexoes.set(chave, conn); existente.online = true;
        enviarPara(conn, { t: 'bemvindo', nome: existente.nome, codigo: Rede.codigo });
        enviarPara(conn, montarEstado());
        if (faseJogo === 'jogo') { toast(`🌐 ${existente.nome} voltou`, 'sucesso'); atualizarTudo(); } else atualizarLobby();
        atualizarPillSala(); Rede.agendarEstado();
        return;
    }
    if (faseJogo !== 'lobby' || !aceitandoJoins) return recusar(conn, 'A partida já começou. Peça para o anfitrião criar outra sala.');
    const r = adicionarJogadorGlobal(nome, { remoto: true, online: true, token });
    if (r !== true) return recusar(conn, r);
    conn.nomeJogador = nome; Rede.conexoes.set(chave, conn);
    enviarPara(conn, { t: 'bemvindo', nome, codigo: Rede.codigo });
    enviarPara(conn, montarEstado());
    toast(`🌐 ${nome} entrou na sala`, 'sucesso');
    atualizarPillSala();
}

function conexaoCaiu(conn) {
    const nome = conn.nomeJogador; if (!nome) return;
    const chave = nome.toLowerCase();
    if (Rede.conexoes.get(chave) !== conn) return;
    Rede.conexoes.delete(chave);
    const j = jogadores.find(x => x.nome === nome); if (!j) return;
    if (faseJogo === 'lobby') {
        jogadores.splice(jogadores.indexOf(j), 1);
        atualizarLobby(); Rede.agendarEstado(); toast(`${nome} saiu da sala`);
    } else {
        j.online = false; toast(`📴 ${nome} desconectou`, 'erro'); atualizarTudo();
    }
    atualizarPillSala();
}

async function executarAcaoRemota(conn, msg) {
    const nome = conn.nomeJogador;
    const erro = m => enviarPara(conn, { t: 'erro', msg: m });
    if (faseJogo !== 'jogo' || jogoAcabou) return erro('A partida não está rolando.');
    const idx = jogadores.findIndex(j => j.nome === nome);
    if (idx < 0) return erro('Você não está nesta partida.');

    if (idx !== turnoAtualIndex || jogadores[idx].morto) return erro('Não é a sua vez.');

    if (msg.a === 'usar') {
        const it = parseInt(msg.item);
        if (!jogadores[idx].inventario[it]) return erro('Item inválido.');
        usarItem(idx, it); return;
    }
    if (msg.a === 'mover') {
        const d = String(msg.destino || '');
        if (estadoTurno.moveu) return erro('Você já andou nesta vez.');
        if (!tem(dadosCasas, d) || !podeAndarPara(d)) return erro('Não dá para andar até lá.');
        moverJogador(d);
    } else if (msg.a === 'comprar') {
        if (jogadores[idx].local !== 'Loja') return erro('Você precisa estar na Loja.');
        const r = await comprarItemDaLoja(parseInt(msg.item));
        if (r !== true) erro(r || 'Não foi possível comprar.');
    } else if (msg.a === 'concluir') {
        if (!estadoTurno.criou) addHistorico(`${nome} passou a vez sem criar nada.`);
        passarTurno(true);
    } else if (msg.a === 'criar') {
        const r = await executarCriacao(String(msg.tipo || ''), msg.dados, false);
        if (r !== true) erro(r || 'Não foi possível criar.');
    }
}

function montarEstado() {
    const pos = mapaNetwork ? mapaNetwork.getPositions() : {};
    return {
        t: 'estado', fase: faseJogo, codigo: Rede.codigo, config: configPartida,
        jogadores: jogadores.map(j => ({ nome: j.nome, cor: j.cor, local: j.local, stats: j.stats, inventario: j.inventario, morto: j.morto, online: j.remoto ? !!j.online : true, remoto: !!j.remoto, rodadasNaCasa: j.rodadasNaCasa || 0 })),
        turno: turnoAtualIndex, rodada: rodadaGlobal, statusGlobais, itens: itensCriados, regras: regrasAtivas, eventos,
        casas: dadosCasas, historico: historico.slice(0, 30), estadoTurno, jogoAcabou, vitoria: dadosVitoria, timer: dadosTimer(),
        nodes: Object.keys(dadosCasas).map(id => ({ id, x: pos[id] ? Math.round(pos[id].x) : 0, y: pos[id] ? Math.round(pos[id].y) : 0 })),
        edges: edgesMap ? edgesMap.get().map(e => ({ id: String(e.id), from: e.from, to: e.to })) : []
    };
}

function setStatusSala(estado, msgExtra) {
    const mapa = {
        conectando: ['⏳ Abrindo a sala online...', 'var(--turn-color)'],
        ok: ['✅ Sala online aberta! Convide seus amigos.', 'var(--success)'],
        caiu: ['⚠️ A conexão com o servidor caiu. Reconectando...', 'var(--accent)'],
        erro: ['❌ Não foi possível abrir a sala online. Confira a internet e tente de novo.', 'var(--accent)']
    };
    const [txt, cor] = mapa[estado] || mapa.erro;
    if (souHost()) { $('status-twitch').innerText = msgExtra || txt; $('status-twitch').style.color = cor; }
    $('sala-dot').className = 'twitch-dot ' + (estado === 'ok' ? 'ok' : estado === 'conectando' ? 'conectando' : 'erro');
    atualizarPillSala();
}

function atualizarPillSala() {
    if (!Rede.papel || !Rede.codigo) return;
    if (souHost()) {
        const remotos = jogadores.filter(j => j.remoto), on = remotos.filter(j => j.online).length;
        $('pill-sala-txt').textContent = Rede.peer && Rede.peer.open ? `Sala ${Rede.codigo} · ${on}/${remotos.length} online` : `Sala ${Rede.codigo} · reabrindo...`;
    } else $('pill-sala-txt').textContent = `Sala ${Rede.codigo}`;
}

function preencherConvite(codigo) {
    document.querySelectorAll('.sala-codigo').forEach(el => el.textContent = codigo);
    document.querySelectorAll('.sala-link').forEach(el => el.textContent = linkDaSala(codigo).replace(/^https?:\/\//, ''));
    const qr = gerarQR(linkDaSala(codigo));
    document.querySelectorAll('.sala-qr').forEach(el => { el.innerHTML = qr; el.style.display = qr ? '' : 'none'; });
}
function mostrarConviteSala(codigo) { preencherConvite(codigo); $('painel-sala').style.display = ''; atualizarPillSala(); }

function gerarQR(texto) {
    if (typeof qrcode === 'undefined') return '';
    try { const q = qrcode(0, 'M'); q.addData(texto); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }
    catch (e) { return ''; }
}

async function copiarLinkSala() {
    if (!Rede.codigo) return;
    const link = linkDaSala(Rede.codigo);
    try {
        if (navigator.share && ehToque()) { await navigator.share({ title: 'O Tabuleiro', text: `Entra na minha sala do Tabuleiro! Código: ${Rede.codigo}`, url: link }); return; }
        await navigator.clipboard.writeText(link);
        toast('🔗 Link copiado! Mande para os seus amigos.', 'sucesso');
    } catch (e) { if (e.name !== 'AbortError') mostrarAlerta(`Copie o link:\n${link}`); }
}

function abrirModalSala() {
    if (!Rede.codigo) return;
    preencherConvite(Rede.codigo);
    $('sala-lista').innerHTML = jogadores.map(j => {
        const st = !j.remoto && souHost() ? '🖥️ neste aparelho' : j.online === false ? '📴 desconectado' : '🟢 conectado';
        return `<div class="historico-item" style="align-items:center;">${avatar(j, 'sm')}<span style="flex:1">${esc(j.nome)}</span><small>${st}</small></div>`;
    }).join('');
    $('sala-convite-host').style.display = souHost() ? '' : 'none';
    abrirModal('modal-sala');
}

// ==========================================================
// CONVIDADO
// ==========================================================
function statusEntrada(msg, tipo) { const el = $('entrar-status'); el.textContent = msg; el.className = 'entrar-status ' + (tipo || ''); }

function acaoEntrar() {
    const codigo = $('entrar-codigo').value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    const nome = $('entrar-nome').value.trim().replace(/\s+/g, ' ').slice(0, 25);
    if (codigo.length !== 5) return statusEntrada('Digite o código de 5 letras da sala.', 'erro');
    if (!nome) return statusEntrada('Digite o seu nome.', 'erro');
    if (typeof Peer === 'undefined') return statusEntrada('Não deu para carregar o modo online. Confira a internet e recarregue a página.', 'erro');
    localStorage.setItem('tabuleiroNome', nome);
    if (!localStorage.getItem('tabuleiroToken')) localStorage.setItem('tabuleiroToken', Math.random().toString(36).slice(2) + Date.now().toString(36));
    Rede.token = localStorage.getItem('tabuleiroToken');
    Rede.papel = 'cliente'; Rede.codigo = codigo; Rede.meuNome = nome; Rede.aceito = false; Rede.saindo = false;
    $('btn-entrar').disabled = true;
    history.replaceState(null, '', '?sala=' + codigo);
    conectarCliente();
}

function conectarCliente() {
    clearTimeout(Rede.reconectando);
    if (Rede.saindo || Rede.papel !== 'cliente') return;
    if (!Rede.aceito) statusEntrada('⏳ Conectando à sala...', '');
    if (!Rede.peer || Rede.peer.destroyed) {
        const peer = new Peer({ config: CONFIG_ICE, debug: 0 });
        Rede.peer = peer;
        peer.on('open', () => abrirConexaoCliente());
        peer.on('error', err => erroCliente(err));
        peer.on('disconnected', () => { if (!peer.destroyed && !Rede.saindo) setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 1500); });
    } else if (Rede.peer.open) abrirConexaoCliente();
    else if (Rede.peer.disconnected) Rede.peer.reconnect();
}

function abrirConexaoCliente() {
    if (Rede.conn && Rede.conn.open) return;
    const conn = Rede.peer.connect(PREFIXO_SALA + Rede.codigo, { reliable: true });
    Rede.conn = conn;
    const limite = setTimeout(() => {
        if (conn.open) return;
        try { conn.close(); } catch (e) { }
        falhaConexao('Não consegui falar com a sala. Confira o código ou tente outra rede (Wi-Fi/4G).');
    }, 15000);
    conn.on('open', () => { clearTimeout(limite); conn.send({ t: 'ola', nome: Rede.meuNome, token: Rede.token }); });
    conn.on('data', msg => { if (msg && typeof msg === 'object') tratarMsgCliente(msg); });
    conn.on('close', () => { clearTimeout(limite); if (Rede.conn === conn) conexaoPerdida(); });
    conn.on('error', () => { });
}

function erroCliente(err) {
    if (err.type === 'peer-unavailable') {
        if (Rede.aceito) return conexaoPerdida(); // anfitrião sumiu: continua tentando
        return falhaConexao('Sala não encontrada. Confira o código (ou o anfitrião fechou a sala).');
    }
    if (['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'].includes(err.type)) {
        if (Rede.aceito) conexaoPerdida(); else falhaConexao('Sem conexão com o servidor. Confira a internet.');
    }
}

function falhaConexao(msg) {
    if (Rede.saindo) return;
    if (Rede.aceito) return conexaoPerdida();
    statusEntrada(msg, 'erro'); $('btn-entrar').disabled = false;
}

function conexaoPerdida() {
    if (Rede.saindo || Rede.papel !== 'cliente') return;
    if (!Rede.aceito) return falhaConexao('A conexão caiu. Tente de novo.');
    $('overlay-rede').style.display = 'flex';
    $('sala-dot').className = 'twitch-dot caiu';
    clearTimeout(Rede.reconectando);
    Rede.reconectando = setTimeout(conectarCliente, 3000);
}

function tratarMsgCliente(msg) {
    switch (msg.t) {
        case 'bemvindo':
            Rede.aceito = true; Rede.meuNome = String(msg.nome || Rede.meuNome).slice(0, 25);
            $('overlay-rede').style.display = 'none'; $('btn-entrar').disabled = false; statusEntrada('', '');
            $('sala-dot').className = 'twitch-dot ok';
            localStorage.setItem('tabuleiroSessao', JSON.stringify({ codigo: Rede.codigo, nome: Rede.meuNome }));
            break;
        case 'recusado':
            Rede.saindo = true; Rede.aceito = false;
            statusEntrada(String(msg.motivo || 'Não foi possível entrar.').slice(0, 140), 'erro');
            $('btn-entrar').disabled = false; mudarTela('tela-entrar');
            setTimeout(() => { try { Rede.peer.destroy(); } catch (e) { } Rede.peer = null; Rede.saindo = false; Rede.papel = null; }, 600);
            break;
        case 'expulso':
            Rede.sair();
            mostrarAlerta('O anfitrião removeu você da sala.').then(() => location.href = location.pathname);
            break;
        case 'estado': aplicarEstado(msg); break;
        case 'timer':
            timer.restante = Math.max(0, Math.floor(+msg.restante || 0)); timer.total = Math.max(1, +msg.total || 1);
            timer.pausado = !!msg.pausado; timer.esgotado = !!msg.esgotado;
            renderizarTimer(); break;
        case 'anuncio': anunciar(String(msg.titulo || '').slice(0, 80), String(msg.sub || '').slice(0, 500), msg.tipo, msg.dur); break;
        case 'erro': toast(String(msg.msg || 'Erro').slice(0, 140), 'erro'); break;
        case 'chat': adicionarMsgChat(String(msg.nome || '').slice(0, 25), String(msg.texto || '').slice(0, 200)); break;
    }
}

// O estado vem de outra máquina: tudo é limpo e convertido antes de usar.
function sanitizarEstado(e) {
    const n = v => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
    const t = (v, max = 200) => String(v ?? '').slice(0, max);
    const arr = v => Array.isArray(v) ? v : [];
    const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    const c = obj(e.config);
    const casas = {};
    Object.entries(obj(e.casas)).slice(0, 300).forEach(([id, v]) => {
        id = t(id, 40); if (nomeProibido(id)) return; v = obj(v);
        casas[id] = {
            id, descricao: t(v.descricao, 120), tipo: tem(TIPOS_CASA, v.tipo) ? v.tipo : 'normal', icone: v.icone ? t(v.icone, 4) : undefined,
            conexoes: arr(v.conexoes).map(x => t(x, 40)), cooldowns: arr(v.cooldowns).map(b => ({ alvo: t(obj(b).alvo, 25), turnos: n(obj(b).turnos) })),
            efeitos: normalizarEfeitos(v.efeitos)
        };
    });
    const stats = s => { const o = {}; Object.entries(obj(s)).slice(0, 20).forEach(([k, v]) => { k = t(k, 20); if (!nomeProibido(k)) o[k] = n(v); }); return o; };
    const item = it => ({ nome: t(obj(it).nome, 40), efeito: t(obj(it).efeito, 120), preco: n(obj(it).preco) });
    const vit = e.vitoria ? obj(e.vitoria) : null;
    return {
        fase: ['lobby', 'sorteio', 'jogo'].includes(e.fase) ? e.fase : 'lobby',
        config: {
            ...CONFIG_PADRAO, maxJogadores: n(c.maxJogadores) || 4, vidaInicial: n(c.vidaInicial) || 1, dinheiroInicial: n(c.dinheiroInicial),
            tempoTurno: n(c.tempoTurno), autoPassar: !!c.autoPassar, tempestade: !!c.tempestade, tempestadeInicio: n(c.tempestadeInicio) || 1,
            tempestadeAumento: n(c.tempestadeAumento) || 1, limiteRodadas: n(c.limiteRodadas), modo: 'online', nomeHost: t(c.nomeHost, 25)
        },
        jogadores: arr(e.jogadores).slice(0, 10).map(j => {
            j = obj(j);
            return { nome: t(j.nome, 25), cor: corSegura(j.cor), local: t(j.local, 40), morto: !!j.morto, online: j.online !== false, remoto: !!j.remoto, rodadasNaCasa: Math.max(0, Math.floor(n(j.rodadasNaCasa))), stats: stats(j.stats), inventario: arr(j.inventario).slice(0, 60).map(item) };
        }),
        turno: Math.max(0, Math.floor(n(e.turno))), rodada: Math.max(1, Math.floor(n(e.rodada))),
        statusGlobais: arr(e.statusGlobais).slice(0, 20).map(s => t(s, 20)),
        itens: arr(e.itens).slice(0, 100).map(item), regras: arr(e.regras).slice(0, 100).map(r => t(r, 240)),
        eventos: arr(e.eventos).slice(0, 50).map(ev => ({ mensagem: t(obj(ev).mensagem, 120), frequencia: Math.max(1, n(obj(ev).frequencia)) })),
        casas, historico: arr(e.historico).slice(0, 30).map(h => ({ rodada: n(obj(h).rodada), texto: t(obj(h).texto, 300) })),
        estadoTurno: { criou: !!obj(e.estadoTurno).criou, moveu: !!obj(e.estadoTurno).moveu }, jogoAcabou: !!e.jogoAcabou,
        vitoria: vit ? { titulo: t(vit.titulo, 60), sub: t(vit.sub, 120), nome: t(vit.nome, 80), rodape: t(vit.rodape, 160), cor: corSegura(vit.cor) } : null,
        timer: { restante: Math.max(0, Math.floor(n(obj(e.timer).restante))), total: Math.max(1, n(obj(e.timer).total)), pausado: !!obj(e.timer).pausado, esgotado: !!obj(e.timer).esgotado },
        nodes: arr(e.nodes).slice(0, 300).map(v => ({ id: t(obj(v).id, 40), x: n(obj(v).x), y: n(obj(v).y) })).filter(v => tem(casas, v.id)),
        edges: arr(e.edges).slice(0, 1000).map(v => ({ id: t(obj(v).id, 80), from: t(obj(v).from, 40), to: t(obj(v).to, 40) })).filter(v => tem(casas, v.from) && tem(casas, v.to))
    };
}

function aplicarEstado(bruto) {
    const e = sanitizarEstado(bruto);
    configPartida = e.config; jogadores = e.jogadores; rodadaGlobal = e.rodada;
    turnoAtualIndex = e.turno < e.jogadores.length ? e.turno : 0;
    statusGlobais = e.statusGlobais; itensCriados = e.itens; regrasAtivas = e.regras; eventos = e.eventos; dadosCasas = e.casas;
    historico = e.historico; estadoTurno = e.estadoTurno; jogoAcabou = e.jogoAcabou; Object.assign(timer, e.timer);
    faseJogo = e.fase;

    if (e.fase === 'lobby') { renderizarEspera(); if (!$('tela-espera').classList.contains('ativa')) mudarTela('tela-espera'); return; }
    if (e.fase === 'sorteio') { mostrarSorteioCliente(); return; }
    if (jogadores.length === 0) return;

    if ($('container-jogo').style.display !== 'flex') {
        pararSorteioCliente();
        mudarTela('container-jogo'); aplicarModoNaInterface();
        criarMapa(e.nodes, e.edges, true);
        renderizarBoasVindas();
        if (!Rede.boasVindas) { Rede.boasVindas = true; abrirModal('modal-boas-vindas'); }
        setTimeout(centralizarMapa, 300);
        manterTelaLigada();
    } else sincronizarMapa(e.nodes, e.edges);

    const minha = ehMinhaVez();
    if (minha && !Rede.ultimaVezMinha) avisarSuaVez();
    Rede.ultimaVezMinha = minha;
    document.title = minha ? '🎯 Sua vez! — O Tabuleiro' : 'O Tabuleiro';
    atualizarTudo();
    if (e.vitoria && !modalAberto('modal-vitoria')) mostrarVitoria(e.vitoria.titulo, e.vitoria.sub, e.vitoria.nome, e.vitoria.rodape, e.vitoria.cor);
}

function sincronizarMapa(nodes, edges) {
    if (!nodesMap) return;
    const ids = new Set(nodes.map(v => v.id));
    const sobrando = nodesMap.getIds().filter(id => !ids.has(id));
    if (sobrando.length) nodesMap.remove(sobrando);
    nodesMap.update(nodes.map(v => noDoMapa(v.id, v.x, v.y, { x: true, y: true })));
    const idsE = new Set(edges.map(v => v.id));
    const sobrandoE = edgesMap.getIds().filter(id => !idsE.has(id));
    if (sobrandoE.length) edgesMap.remove(sobrandoE);
    edgesMap.update(edges);
}

function avisarSuaVez() {
    anunciar('🎯 Sua vez!', 'Crie algo e, se quiser, ande 1 casa.', 'vez', 2200);
    bip(880, 0.15); setTimeout(() => bip(1100, 0.2), 160);
    if (navigator.vibrate) navigator.vibrate([150, 80, 150]);
    if (window.matchMedia('(max-width: 1100px)').matches) mudarVista('acoes');
    const eu = meuJogador(); if (eu) setTimeout(() => focarNaCasa(eu.local), 400);
}

function renderizarEspera() {
    $('espera-codigo').textContent = Rede.codigo || '';
    $('espera-contador').textContent = `Jogadores: ${jogadores.length} / ${configPartida.maxJogadores}`;
    $('espera-lista').innerHTML = jogadores.map(j => `<li>${avatar(j)}<span class="nome">${esc(j.nome)}</span>${j === meuJogador() ? '<span class="tag-voce">VOCÊ</span>' : ''}${!j.remoto ? '<span class="tag-online">👑 anfitrião</span>' : ''}</li>`).join('');
}

function mostrarSorteioCliente() {
    if ($('tela-sorteio').classList.contains('ativa')) return;
    mudarTela('tela-sorteio');
    $('titulo-sorteio').innerText = 'Sorteando a ordem...';
    $('ordem-final-lista').style.display = 'none';
    const roleta = $('roleta-nomes'); roleta.style.display = 'block';
    clearInterval(Rede.intervaloSorteio);
    Rede.intervaloSorteio = setInterval(() => {
        if (!jogadores.length) return;
        const j = jogadores[Math.floor(Math.random() * jogadores.length)];
        roleta.innerText = j.nome; roleta.style.color = j.cor;
    }, 100);
}
function pararSorteioCliente() { clearInterval(Rede.intervaloSorteio); Rede.intervaloSorteio = null; }

function sairDaSala() {
    Rede.sair();
    location.href = location.pathname;
}

// ==========================================================
// CHAT DA SALA (modo online)
// ==========================================================
function enviarChat() {
    const input = $('chat-input'), texto = input.value.trim().slice(0, 200);
    if (!texto) return;
    input.value = '';
    if (souCliente()) {
        if (!Rede.conn || !Rede.conn.open) { toast('Sem conexão com a sala...', 'erro'); return; }
        Rede.conn.send({ t: 'chat', texto });
    } else distribuirChat(configPartida.nomeHost || 'Anfitrião', texto);
}

function distribuirChat(nome, texto) {
    adicionarMsgChat(nome, texto);
    Rede.broadcast({ t: 'chat', nome, texto });
}

function adicionarMsgChat(nome, texto) {
    const box = $('chat-jogador-atual');
    const vazio = box.querySelector('.chat-vazio'); if (vazio) vazio.remove();
    const j = jogadores.find(x => x.nome === nome);
    const minha = souCliente() ? nome === Rede.meuNome : nome === configPartida.nomeHost;
    const el = document.createElement('div'); el.className = 'chat-msg' + (minha ? ' minha' : '');
    const autor = document.createElement('span'); autor.className = 'chat-autor'; autor.textContent = nome; autor.style.color = corSegura(j && j.cor);
    const bolha = document.createElement('div'); bolha.className = 'chat-bolha'; bolha.textContent = texto;
    el.append(autor, bolha); box.appendChild(el);
    while (box.children.length > 120) box.firstElementChild.remove();
    box.scrollTop = box.scrollHeight;

    if (!modalAberto('modal-chat')) {
        mensagensNaoLidas++; $('notificacao-chat').innerText = mensagensNaoLidas; $('notificacao-chat').style.display = 'flex';
        if (!minha) toast(`💬 ${nome}: ${texto.slice(0, 70)}`);
    }
    // Prévia para o Mestre: o que o jogador da vez está pedindo
    const vez = jogadorDaVez();
    if (!souCliente() && vez && vez.nome === nome) { const p = $('ultima-msg-chat'); p.textContent = texto; p.style.display = 'block'; }
}

// ==========================================================
// INTERFACE: modo, navegação no celular, tela ligada
// ==========================================================
function aplicarModoNaInterface() {
    const modo = configPartida.modo || 'local';
    document.body.classList.toggle('cliente', souCliente());
    document.body.classList.toggle('online', modo === 'online');
    document.querySelector('.pill-twitch').style.display = modo === 'twitch' ? '' : 'none';
    $('pill-sala').style.display = modo === 'online' ? '' : 'none';
    $('chat-form').style.display = modo === 'online' ? '' : 'none';
    $('chat-titulo').textContent = modo === 'online' ? '💬 Chat da sala' : '💬 Chat da vez';
    if (modo === 'online') $('chat-subtitulo').innerText = 'Todo mundo na sala vê estas mensagens.';
    $('painel-sala').style.display = modo === 'online' && Rede.codigo ? '' : 'none';
    $('dica-lobby').innerHTML = modo === 'twitch' ? 'Digite <code>!join</code> no chat' : modo === 'online' ? 'Amigos entram pelo código ou link' : 'Adicione os jogadores abaixo';
    $('btn-entrar-host').textContent = `👑 Entrar como ${configPartida.nomeHost || 'Arthur'}`;
    atualizarPillSala();
}

function mudarVista(v) {
    document.body.dataset.vista = v;
    document.querySelectorAll('#nav-mobile button').forEach(b => b.classList.toggle('ativa', b.dataset.vista === v));
    if (v === 'mapa' && mapaNetwork) setTimeout(() => { mapaNetwork.setSize('100%', '100%'); mapaNetwork.redraw(); }, 30);
}

function atualizarNavMobile() {
    const minha = souCliente() && ehMinhaVez();
    $('nav-badge-vez').style.display = minha ? '' : 'none';
    $('nav-vez-label').textContent = souCliente() ? (minha ? 'Sua vez!' : 'Você') : 'Mestre';
}

let telaLigada = null;
async function manterTelaLigada() {
    try {
        if (!('wakeLock' in navigator) || telaLigada || document.visibilityState !== 'visible') return;
        telaLigada = await navigator.wakeLock.request('screen');
        telaLigada.addEventListener('release', () => { telaLigada = null; });
    } catch (e) { /* navegador não suporta ou negou */ }
}

function iniciarInterface() {
    escolherModo('local');
    const nomeSalvo = localStorage.getItem('tabuleiroNome') || '';
    $('config-nome').value = nomeSalvo || 'Arthur';
    $('entrar-nome').value = nomeSalvo;
    $('entrar-codigo').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); });
    ['entrar-codigo', 'entrar-nome'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') acaoEntrar(); }));
    document.body.dataset.vista = 'mapa';

    const sala = (new URLSearchParams(location.search).get('sala') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (sala) {
        $('entrar-codigo').value = sala; mudarTela('tela-entrar');
        statusEntrada(nomeSalvo ? 'Confira seu nome e toque em Entrar.' : 'Digite seu nome para entrar.', '');
        if (!nomeSalvo) setTimeout(() => $('entrar-nome').focus(), 150);
        // Já estava nessa sala (página recarregou)? Volta sozinho.
        let sessao = null; try { sessao = JSON.parse(localStorage.getItem('tabuleiroSessao')); } catch (e) { }
        if (sessao && sessao.codigo === sala && sessao.nome) { $('entrar-nome').value = sessao.nome; setTimeout(acaoEntrar, 200); }
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return;
        if (faseJogo === 'jogo') manterTelaLigada();
        if (souCliente() && Rede.aceito && (!Rede.conn || !Rede.conn.open)) conectarCliente();
    });
    window.addEventListener('pagehide', () => {
        if (!souHost()) return;
        try { salvarJogo(); } catch (e) { }
        try { if (Rede.peer) Rede.peer.destroy(); } catch (e) { }
    });
    window.addEventListener('pageshow', e => {
        if (e.persisted && souHost() && Rede.codigo && faseJogo !== 'menu') hospedarSala(Rede.codigo).catch(() => { });
    });
    window.addEventListener('beforeunload', e => {
        if ((souHost() && faseJogo !== 'menu') || (souCliente() && faseJogo === 'jogo')) { e.preventDefault(); e.returnValue = ''; }
    });
}
