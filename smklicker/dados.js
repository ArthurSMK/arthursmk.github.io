'use strict';
/* =====================================================================
   SMKlicker 4.0 · DADOS DO JOGO
   O Gatinho de Terno e os cargos do servidor Amassa Pãozinho.
   Tudo que é conteúdo fica aqui. Para mudar um nome, preço ou efeito,
   edite a linha. Os upgrades por nível e as conquistas são gerados
   a partir das listas abaixo (veja as funções no fim do arquivo).
   Campo "img" (opcional) em qualquer item: caminho de um ícone próprio.
   ===================================================================== */

const FATOR_PRECO = 1.14;     // cada unidade comprada deixa a próxima 14% mais cara
const VENDA_BASE = 0.35;      // vender devolve 35% do preço atual

// ---------- CARGOS (produtores) ----------
// custo: preço da 1ª unidade · pps: pãezinhos por segundo de cada unidade
// niveis: nomes dos 13 upgrades do cargo (cada um dobra a produção dele)
const CARGOS = [
    { id: 'amassador', icone: '🐈', nome: 'Amassador de Pãozinho', plural: 'Amassadores', custo: 10, pps: 0.1,
      desc: 'Amassa a coberta com as patinhas até sair um pãozinho. A base de todo o servidor.',
      niveis: ['Coberta Macia', 'Patinhas Aquecidas', 'Massa Fofinha', 'Edredom de Plumas', 'Técnica do Vai e Vem', 'Amassada Sincronizada', 'Padaria de Pelúcia', 'Fermento Ronronante', 'Forno a Lenha Felino', 'Amassada Ancestral', 'Massa Madre das Sete Vidas', 'Pãozinho Quântico', 'A Grande Amassada'] },
    { id: 'ronronador', icone: '😽', nome: 'Ronronador', plural: 'Ronronadores', custo: 75, pps: 0.42,
      desc: 'Ronrona tão alto que o pão cresce sozinho.',
      niveis: ['Motorzinho Ligado', 'Ronrom em Estéreo', 'Graves Reforçados', 'Ronrom de Trator', 'Caixa de Som Bluetooth', 'Ronrom Terapêutico', 'Coral de Ronrons', 'Ronrom Sísmico', 'Frequência Curativa', 'Ronrom Orquestral', 'Ressonância Planetária', 'O Ronrom Que Move Marés', 'Big Bang Ronronado'] },
    { id: 'derrubador', icone: '🥛', nome: 'Derrubador de Copo', plural: 'Derrubadores', custo: 590, pps: 1.8,
      desc: 'Olha nos seus olhos e empurra o copo da mesa. Sem pressa. Sem remorso.',
      niveis: ['Copo de Plástico', 'Taça da Vó', 'Copo Americano', 'Caneca do Café', 'Jarra de Suco', 'Taça de Cristal', 'Vaso da Sala', 'Aquário (Vazio, Ufa)', 'Estante Inteira', 'Prateleira da Loja', 'Torre de Pratos', 'A Lua Saiu da Órbita', 'Derrubada Cósmica'] },
    { id: 'laser', icone: '🔴', nome: 'Caçador de Laser', plural: 'Caçadores de Laser', custo: 4800, pps: 8.2,
      desc: 'Persegue o pontinho vermelho com uma dedicação que nenhum humano tem.',
      niveis: ['Pontinho na Parede', 'Pulo de Emboscada', 'Bunda Rebolando', 'Laser Verde (Lendário)', 'Laser Duplo', 'Caçada no Teto', 'Mira Infravermelha', 'Pontinho Dançante', 'Laser de Show de Rock', 'Feixe Orbital', 'Laser Que Atravessa Paredes', 'Caçar o Próprio Reflexo', 'Pegou o Pontinho (?!)'] },
    { id: 'dorminhoco', icone: '🛋️', nome: 'Dorminhoco do Sofá', plural: 'Dorminhocos', custo: 41000, pps: 39,
      desc: 'Dorme 18 horas por dia. Gera pãezinhos sonhando com pãezinhos.',
      niveis: ['Soneca de 5 Minutos', 'Almofada Quentinha', 'Raio de Sol na Janela', 'Pose de Pãozinho', 'Barriga pra Cima', 'Cochilo Profissional', 'Sono REM Produtivo', 'Hibernação de Inverno', 'Sonho Lúcido', 'Coma Alimentar', 'Dormir em Outra Dimensão', 'Sono Eterno (Com Lanche)', 'O Grande Cochilo'] },
    { id: 'mordedor', icone: '🔌', nome: 'Mordedor de Fio', plural: 'Mordedores de Fio', custo: 367000, pps: 190,
      desc: 'Testa a qualidade de todos os cabos da casa. Com os dentes.',
      niveis: ['Fone de Ouvido', 'Carregador do Celular', 'Cabo HDMI', 'Fio do Mouse', 'Extensão da Sala', 'Cabo de Rede', 'Fibra Óptica', 'Cabo Submarino', 'Linha de Alta Tensão', 'Cabo da Internet Mundial', 'Fio da Realidade', 'Cordão Cósmico', 'Mordeu o Big Bang'] },
    { id: 'teclado', icone: '⌨️', nome: 'Sentador de Teclado', plural: 'Sentadores de Teclado', custo: 3.4e6, pps: 1000,
      desc: 'Senta no teclado bem na hora da reunião. Às vezes digita algo útil.',
      niveis: ['asdfghjkl', 'Teclado Quentinho', 'Mandou Mensagem pro Chefe', 'Apagou o Trabalho Todo', 'Ctrl+Alt+Miau', 'Digitou um Código Que Compila', 'Programador Sênior', 'Hackeou a NASA Sem Querer', 'Escreveu um Romance', 'Teclado Mecânico RGB', 'Digitação Telepática', 'Compilou o Universo', 'Sentou no Servidor Mundial'] },
    { id: 'fiscal', icone: '📦', nome: 'Fiscal da Caixa de Papelão', plural: 'Fiscais da Caixa', custo: 3.3e7, pps: 5400,
      desc: 'Toda caixa que chega precisa ser inspecionada por dentro. Demoradamente.',
      niveis: ['Caixa de Sapato', 'Caixa da Geladeira', 'Caixa com Furinho', 'Fortaleza de Papelão', 'Castelo de Caixas', 'Caixa Prime', 'Armazém Inteiro', 'Caixa de Pandora', 'Caixa Que Cabe Tudo', 'Caixa Tesserato', 'Caixa Dentro da Caixa', 'A Caixa Infinita', 'O Universo É uma Caixa'] },
    { id: 'espiao', icone: '🪟', nome: 'Espião da Janela', plural: 'Espiões da Janela', custo: 3.25e8, pps: 29000,
      desc: 'Vigia os passarinhos e faz aquele "ek-ek-ek". Ninguém sabe o que ele anota.',
      niveis: ['Cortina Aberta', 'Ek-Ek-Ek', 'Binóculo de Brinquedo', 'Relatório dos Pombos', 'Vigia Noturno', 'Rede de Informantes', 'Agente 00-Miau', 'Satélite de Bigode', 'Vigiando a Vizinhança', 'Vigiando a Cidade', 'Vigiando o Planeta', 'Janela Para o Multiverso', 'Olho Que Tudo Vê'] },
    { id: 'novelo', icone: '🧶', nome: 'Caçador de Novelo', plural: 'Caçadores de Novelo', custo: 3.3e9, pps: 170000,
      desc: 'Desenrola o novelo pela casa inteira. Os pãezinhos ficam presos na lã.',
      niveis: ['Novelinho de Lã', 'Fio Desenrolado', 'Casa Enrolada', 'Tricô Acidental', 'Novelo Gigante', 'Fábrica de Lã', 'Ovelha Aliada', 'Teia de Novelo', 'Novelo de Seda', 'Fio do Destino', 'Novelo Estelar', 'Desenrolou o Tempo', 'O Novelo Primordial'] },
    { id: 'sache', icone: '🐟', nome: 'Ladrão de Sachê', plural: 'Ladrões de Sachê', custo: 3.6e10, pps: 1.0e6,
      desc: 'Ouve o barulho do sachê abrindo do outro lado do bairro.',
      niveis: ['Barulhinho do Pacote', 'Sachê de Salmão', 'Assalto à Despensa', 'Esconderijo Secreto', 'Gangue do Sachê', 'Golpe na Pet Shop', 'Fábrica de Sachê', 'Contrabando de Atum', 'Banco de Sachês', 'Sachê de Caviar', 'Roubo do Século', 'Sachê Interestelar', 'O Sachê Sagrado'] },
    { id: 'zoomies', icone: '💨', nome: 'Corredor das 3 da Manhã', plural: 'Corredores', custo: 3.9e11, pps: 6.1e6,
      desc: 'Às 3h ele corre pela casa como se fosse fugir da polícia. Gera energia pura.',
      niveis: ['Corridinha no Corredor', 'Derrapada na Curva', 'Parede Como Trampolim', 'Zoomies em Grupo', 'Velocidade do Som', 'Parkour Felino', 'Corrida no Teto', 'Quebrou a Barreira do Som', 'Velocidade da Luz', 'Correu Pra Ontem', 'Wormhole na Cozinha', 'Maratona Intergaláctica', 'Zoomies Eterno'] },
    { id: 'unhas', icone: '🪵', nome: 'Afiador de Unhas', plural: 'Afiadores de Unhas', custo: 4.4e12, pps: 3.8e7,
      desc: 'Afia as unhas no sofá novo. O sofá virou arte moderna.',
      niveis: ['Sofá Velho', 'Sofá Novo (RIP)', 'Arranhador de Sisal', 'Poltrona do Vô', 'Tapete Persa', 'Porta de Madeira', 'Unhas de Diamante', 'Arranhou o Concreto', 'Arranhou o Aço', 'Garras de Adamantium', 'Arranhou o Espaço-Tempo', 'Unhas Galácticas', 'O Arranhão Final'] },
    { id: 'miador', icone: '🌙', nome: 'Miador de Madrugada', plural: 'Miadores', custo: 5.2e13, pps: 2.5e8,
      desc: 'Mia para a parede às 4 da manhã. A parede responde com pãezinhos.',
      niveis: ['Miado Baixinho', 'Miado no Corredor', 'Miado Ecoando', 'Concerto das 4h', 'Coral da Vizinhança', 'Miado com Microfone', 'Ópera Felina', 'Miado Ultrassônico', 'Miado de Show em Estádio', 'Miado Ouvido em Marte', 'Miado Que Acorda Deuses', 'Sinfonia Cósmica', 'O Último Miado'] },
    { id: 'executivo', icone: '🤵', nome: 'Gato de Terno Executivo', plural: 'Executivos', custo: 6.3e14, pps: 1.7e9,
      desc: 'Usa terno e gravata. Fecha negócios com um único piscar lento.',
      niveis: ['Gravata Listrada', 'Terno Sob Medida', 'Pasta de Couro', 'Reunião de Diretoria', 'Piscada de Confiança', 'Abotoaduras de Ouro', 'Escritório na Cobertura', 'Fusão de Empresas', 'Bolsa de Valores', 'CEO do Planeta', 'Conglomerado Galáctico', 'Terno de Matéria Escura', 'O Gatinho de Terno Supremo'] },
    { id: 'telhado', icone: '🏘️', nome: 'Gangue do Telhado', plural: 'Gangues do Telhado', custo: 7.8e15, pps: 1.2e10,
      desc: 'Os gatos do bairro se reúnem no telhado. Planos são feitos.',
      niveis: ['Reunião ao Luar', 'Senha Secreta', 'Território Marcado', 'Aliança dos Bairros', 'Gangue da Cidade', 'Rede de Telhados', 'Máfia dos Bigodes', 'Domínio Estadual', 'Império dos Telhados', 'Telhado Mundial', 'Telhado Orbital', 'Telhado das Estrelas', 'O Telhado do Mundo'] },
    { id: 'conselho', icone: '🎩', nome: 'Conselho dos Bigodes', plural: 'Conselheiros', custo: 9.9e16, pps: 8.2e10,
      desc: 'Os gatos mais sábios do servidor. Decidem tudo em silêncio absoluto.',
      niveis: ['Cartola de Veludo', 'Monóculo Dourado', 'Bigode Encerado', 'Voto Silencioso', 'Mesa Redonda', 'Decreto Felino', 'Biblioteca Antiga', 'Profecia dos Bigodes', 'Conselho Intergaláctico', 'Sabedoria Infinita', 'Bigode Que Sente o Futuro', 'O Grande Conselho', 'Bigode Primordial'] },
    { id: 'schrodinger', icone: '⚛️', nome: 'Gato de Schrödinger', plural: 'Gatos de Schrödinger', custo: 1.3e18, pps: 5.9e11,
      desc: 'Está vivo e dormindo ao mesmo tempo. Produz em todas as possibilidades.',
      niveis: ['Caixa Fechada', 'Superposição', 'Colapso da Função', 'Emaranhamento', 'Tunelamento Felino', 'Gato Probabilístico', 'Muitos Mundos', 'Observador Observado', 'Paradoxo Ronronante', 'Realidade Opcional', 'Gato em Todos os Lugares', 'A Caixa Se Abriu Sozinha', 'O Gato Que Observa Você'] },
    { id: 'astronauta', icone: '🚀', nome: 'Gato Astronauta', plural: 'Gatos Astronautas', custo: 1.7e19, pps: 4.3e12,
      desc: 'Foi buscar o pontinho vermelho em Marte. Achou pãezinhos.',
      niveis: ['Capacete Aquário', 'Treino de Gravidade Zero', 'Foguete de Papelão', 'Pouso na Lua', 'Base em Marte', 'Padaria Espacial', 'Cinturão de Asteroides', 'Anéis de Saturno', 'Fora do Sistema Solar', 'Colônia em Andrômeda', 'Pulo Entre Galáxias', 'Borda do Universo', 'Além da Borda'] },
    { id: 'bastet', icone: '🌌', nome: 'Divindade Felina', plural: 'Divindades Felinas', custo: 2.4e20, pps: 3.4e13,
      desc: 'Os antigos adoravam gatos. Eles nunca esqueceram disso.',
      niveis: ['Templo de Areia', 'Oferenda de Sachê', 'Pirâmide de Pãezinhos', 'Sacerdotes Ronronantes', 'Estátua de Ouro', 'Panteão Felino', 'Bênção das Sete Vidas', 'Olhar Divino', 'Criação de Mundos', 'Céu de Novelos', 'Deusa das Galáxias', 'Onipresença Felina', 'O Gato Era Deus o Tempo Todo'] }
];

// Preço e quantidade exigida de cada nível dos upgrades de cargo
const NIVEIS_CARGO = [
    { req: 1, mult: 8 }, { req: 5, mult: 40 }, { req: 20, mult: 400 }, { req: 50, mult: 2e4 },
    { req: 80, mult: 2e6 }, { req: 120, mult: 2e8 }, { req: 160, mult: 2e10 }, { req: 200, mult: 2e13 },
    { req: 250, mult: 2e16 }, { req: 300, mult: 2e19 }, { req: 350, mult: 2e22 }, { req: 400, mult: 2e25 },
    { req: 500, mult: 2e30 }
];
// cores das molduras por nível (madeira → bronze → prata → ouro → … → cósmico)
const CORES_NIVEL = ['#a87b4f', '#c9894f', '#b8c2cc', '#f2c94c', '#6fd3a8', '#5fb4ff', '#b48cff', '#ff7ab6', '#ff5c5c', '#ffffff', '#7cf7ff', '#ffe27a', '#ff9d2e'];

// ---------- PARCERIAS ENTRE CARGOS ----------
// [cargo de cima, cargo de baixo, nome nível 1, nome nível 2, piada]
const PARCERIAS = [
    ['derrubador', 'amassador', 'Pãozinho no Chão', 'Migalhas Por Toda Parte', 'Amassou, derrubou, comeu.'],
    ['laser', 'ronronador', 'Ronrom de Caçador', 'Emboscada Ronronante', 'Ronrona até o pontinho chegar perto.'],
    ['dorminhoco', 'derrubador', 'Copo no Sofá', 'Soneca Molhada', 'Derrubou o copo e foi dormir em cima.'],
    ['mordedor', 'laser', 'Laser Sem Bateria', 'Cabo do Laser Mordido', 'Ninguém mais tem laser na casa.'],
    ['teclado', 'dorminhoco', 'Cochilo no Notebook', 'Teclado Aquecido', 'O lugar mais quente da casa.'],
    ['fiscal', 'mordedor', 'Caixa de Fios', 'Cabo Dentro da Caixa', 'A caixa vinha com cabos. Vinha.'],
    ['espiao', 'teclado', 'Relatório Digitado', 'Dossiê dos Pombos', 'Espiou e digitou tudo. Em asdfgh.'],
    ['novelo', 'fiscal', 'Novelo na Caixa', 'Ninho de Lã', 'A caixa perfeita tem um novelo dentro.'],
    ['sache', 'espiao', 'Vigia da Despensa', 'Operação Sachê', 'Do alto da janela se vê o mercadinho.'],
    ['zoomies', 'novelo', 'Lã em Alta Velocidade', 'Rastro de Novelo', 'Correu e levou o novelo junto.'],
    ['unhas', 'sache', 'Abrindo o Sachê na Unha', 'Garras Gourmet', 'Não precisa de tesoura.'],
    ['miador', 'zoomies', 'Grito de Largada', 'Corrida Com Trilha Sonora', 'Mia, corre, mia, corre.'],
    ['executivo', 'unhas', 'Assinatura com a Unha', 'Contrato Arranhado', 'Toda assinatura vale ouro.'],
    ['telhado', 'miador', 'Hino do Telhado', 'Coral da Gangue', 'A reunião começa com um miado.'],
    ['conselho', 'executivo', 'Acionista de Bigode', 'Assembleia Geral', 'Terno de dia, cartola à noite.'],
    ['schrodinger', 'conselho', 'Votação Quântica', 'Decreto Superposto', 'A decisão foi sim e não.'],
    ['astronauta', 'telhado', 'Telhado de Lançamento', 'Gangue Espacial', 'O telhado era só o começo.'],
    ['bastet', 'astronauta', 'Templo nas Estrelas', 'Peregrinação Cósmica', 'Os deuses moram lá em cima.'],
    ['executivo', 'amassador', 'Café da Manhã Executivo', 'Pãozinho na Reunião', 'Toda reunião começa com pãozinho.']
];

// ---------- PATINHAS (clique) ----------
const PATINHAS = [
    { id: 'pat1', icone: '🐾', nome: 'Patinha Macia', desc: 'Cliques valem o dobro.', custo: 120, mult: 2, reqCliques: 1 },
    { id: 'pat2', icone: '🫘', nome: 'Patinha de Feijãozinho', desc: 'Cliques valem o dobro. Os feijõezinhos rosas fazem toda a diferença.', custo: 900, mult: 2, reqCliques: 50 },
    { id: 'pat3', icone: '🧤', nome: 'Patinha de Luva Branca', desc: 'Cliques valem o dobro. Combina com o terno.', custo: 12000, mult: 2, reqCliques: 300 }
];
const PATINHAS_PPS = ['Unhas Aparadas', 'Amassada Firme', 'Patada Precisa', 'Pata Dupla', 'Amassada Turbo', 'Patinha Hidráulica', 'Pata de Leão', 'Patada Sônica', 'Pata Biônica', 'Patada Atômica', 'Pata da Bastet', 'A Patinha Que Amassa Galáxias'];

// ---------- RECEITAS DE PÃOZINHO (multiplicadores globais) ----------
const RECEITAS = ['Pão Francês', 'Pão de Queijo', 'Sonho de Padaria', 'Pão de Forma', 'Bisnaguinha', 'Rosquinha de Leite', 'Pão Doce com Coco', 'Brioche', 'Croissant', 'Pão Sírio',
    'Baguete', 'Pão de Mel', 'Focaccia', 'Bagel', 'Pão Australiano', 'Panetone', 'Pão de Batata', 'Pão Italiano', 'Cinnamon Roll', 'Pão na Chapa',
    'Pão com Ovo', 'Pão de Alho', 'Pão Recheado de Sachê', 'Pão em Formato de Gato', 'Pão de Atum Gourmet', 'Pão Que Ronrona', 'Pão Dourado', 'Pão de Cristal', 'Pão de Nuvem', 'Pão Flutuante',
    'Pão de Lava', 'Pão Estelar', 'Pão de Nebulosa', 'Pão de Antimatéria', 'Pão de Matéria Escura', 'Pão do Buraco Negro', 'Pão Quadridimensional', 'Pão do Multiverso', 'Pão Que Se Amassa Sozinho', 'O Pãozinho Perfeito'];

// ---------- COLEIRAS (Ronrom: cada conquista vale 1) ----------
const COLEIRAS = [
    ['Coleira de Pano', 0.5], ['Coleira com Sininho', 1], ['Coleira de Couro', 1.5], ['Coleira com Plaquinha', 2], ['Coleira de Veludo', 2.5], ['Coleira de Strass', 3],
    ['Coleira de Prata', 3.5], ['Coleira de Ouro', 4], ['Coleira de Diamante', 4.5], ['Gravata de Seda', 5], ['Gravata Cravejada', 5.5], ['A Gravata do Gatinho de Terno', 6]
];

// ---------- BORBOLETA DOURADA (upgrades) ----------
// efeito: freq (aparece mais) · dur (efeitos duram mais) · vida (fica mais na tela)
//         fornada (Fornada rende mais) · negra (libera a Borboleta Negra) · sorte (Negra menos azarada)
const UPG_BORBOLETA = [
    { id: 'b_sino', icone: '🔔', nome: 'Sininho na Janela', desc: 'A Borboleta Dourada aparece 30% mais vezes.', custo: 7.7e6, efeito: 'freq', valor: 1.3, req: 7 },
    { id: 'b_jardim', icone: '🌸', nome: 'Jardim de Flores', desc: 'A Borboleta Dourada aparece 30% mais vezes.', custo: 7.7e9, efeito: 'freq', valor: 1.3, req: 27 },
    { id: 'b_foto', icone: '📸', nome: 'Fotógrafo de Borboletas', desc: 'Os efeitos da Borboleta Dourada duram 50% mais.', custo: 7.7e8, efeito: 'dur', valor: 1.5, req: 17 },
    { id: 'b_lenta', icone: '🐌', nome: 'Asinhas Preguiçosas', desc: 'A Borboleta Dourada fica 50% mais tempo na tela.', custo: 7.7e7, efeito: 'vida', valor: 1.5, req: 12 },
    { id: 'b_forno', icone: '🔥', nome: 'Forno Pré-Aquecido', desc: 'A Fornada da Borboleta rende o dobro (e o limite do banco também).', custo: 7.7e11, efeito: 'fornada', valor: 2, req: 47 },
    { id: 'b_negra', icone: '🐈‍⬛', nome: 'O Gato Preto do Telhado', desc: 'Libera a Borboleta Negra: mais risco, efeitos mais fortes. Dá para desligar nas Opções.', custo: 7.7e13, efeito: 'negra', valor: 1, req: 77 },
    { id: 'b_sorte', icone: '🍀', nome: 'Gato Preto Dá Sorte', desc: 'A Borboleta Negra tem metade da chance de efeitos ruins.', custo: 7.7e16, efeito: 'sorte', valor: 0.5, req: 177 },
    { id: 'b_dupla', icone: '🦋', nome: 'Borboletário', desc: 'A Borboleta Dourada aparece mais 30% das vezes e fica mais 30% na tela.', custo: 7.7e19, efeito: 'freqvida', valor: 1.3, req: 377 }
];

// ---------- MOMENTOS DA LIVE (upgrades de história) ----------
// efeito: { global: x } multiplica tudo · { cargo: 'id', mult: x } · { clique: x }
// req: total de pãezinhos produzidos nesta vida para aparecer
const MOMENTOS = [
    { id: 'm_dedo', icone: '👆', nome: 'Dedo Indicador Treinado', desc: 'Anos de "F" no chat deram resultado.', custo: 2e3, req: 500, efeito: { clique: 1.5 } },
    { id: 'm_sai_fora', icone: '🚫', nome: '"Sai Fora, Man"', desc: 'Ronronadores x3. Ronrom de quem não quer papo.', custo: 3e5, req: 5e4, efeito: { cargo: 'ronronador', mult: 3 } },
    { id: 'm_miojo1', img: 'upgrades/miojo-1.png', nome: 'O Trágico Fim do Miojo', desc: 'A Nikk derruba o miojo de novo. Derrubadores de Copo x3: eles se sentiram representados.', custo: 2e6, req: 3e5, efeito: { cargo: 'derrubador', mult: 3 } },
    { id: 'm_ja_volto', icone: '⏸️', nome: 'Tela de "Já Volto"', desc: 'Produção +10%. O "já volto" durou 40 minutos e ninguém saiu.', custo: 5e6, req: 1e6, efeito: { global: 1.1 } },
    { id: 'm_morango1', img: 'upgrades/morango-1.png', nome: '"Eu Preciso Desse Morango Muito!"', desc: 'Foco absoluto. Cliques x3.', custo: 3e7, req: 5e6, efeito: { clique: 3 } },
    { id: 'm_c4', img: 'upgrades/euro-1.png', nome: 'A Carga de C4 do Luquinhas', desc: 'O chat inteiro protege a carga. Caçadores de Laser x3.', custo: 1e8, req: 2e7, efeito: { cargo: 'laser', mult: 3 } },
    { id: 'm_atraso', icone: '⏰', nome: 'Atraso Crônico', desc: 'Produção +10%. A live das 20h começou 20h47, como sempre.', custo: 4e8, req: 8e7, efeito: { global: 1.1 } },
    { id: 'm_joon1', img: 'upgrades/joon-1.png', nome: 'A Gank Histórica do Joon', desc: 'Uma raid gigante de gatinhos novos. Produção +15%.', custo: 2e9, req: 4e8, efeito: { global: 1.15 } },
    { id: 'm_miojo2', img: 'upgrades/miojo-2.png', nome: 'Luto Nacional pelo Miojo', desc: 'Todos mandam "F". Dorminhocos x3 (de tristeza).', custo: 8e9, req: 2e9, efeito: { cargo: 'dorminhoco', mult: 3 } },
    { id: 'm_hangar1', img: 'upgrades/hangar-1.png', nome: 'A Revolta do Hangar', desc: 'Explorou o hangar à toa. Espiões da Janela x3: agora eles conhecem todos os mapas.', custo: 5e10, req: 1e10, efeito: { cargo: 'espiao', mult: 3 } },
    { id: 'm_bask1', img: 'upgrades/bask-1.png', nome: 'Cesta de 3 Pontos no Lixo', desc: 'A jogada de mestre do Overcooked. Mordedores de Fio x3.', custo: 2e11, req: 5e10, efeito: { cargo: 'mordedor', mult: 3 } },
    { id: 'm_trem1', img: 'upgrades/train-1.png', nome: '"Lion, The Train!"', desc: 'O susto acordou a live inteira. Corredores das 3 da Manhã x3.', custo: 2e12, req: 4e11, efeito: { cargo: 'zoomies', mult: 3 } },
    { id: 'm_morango2', img: 'upgrades/morango-2.png', nome: 'A Obsessão Pelo Morango', desc: 'O foco transcendeu o jogo. Cliques x5.', custo: 6e12, req: 1e12, efeito: { clique: 5 } },
    { id: 'm_euro2', img: 'upgrades/euro-2.png', nome: 'A Escolta Armada do Chat', desc: 'Tentaram roubar a carga. Ladrões de Sachê x3 (concorrência eliminada).', custo: 3e13, req: 6e12, efeito: { cargo: 'sache', mult: 3 } },
    { id: 'm_top1', icone: '🏆', nome: '"Its Arthur SMK, Top 1 From Brazil"', desc: 'Produção +20%.', custo: 1e14, req: 2e13, efeito: { global: 1.2 } },
    { id: 'm_miojo3', img: 'upgrades/miojo-3.png', nome: 'Arthur Enlatado', desc: 'A iguaria mais esquisita da Lojinho. Fiscais da Caixa x3: chegou uma caixa de latas.', custo: 4e14, req: 1e14, efeito: { cargo: 'fiscal', mult: 3 } },
    { id: 'm_joon2', img: 'upgrades/joon-2.png', nome: 'Apoio dos Primórdios', desc: 'O LittleBigJoon estava lá desde o início. Amassadores x5.', custo: 2e15, req: 5e14, efeito: { cargo: 'amassador', mult: 5 } },
    { id: 'm_euro3', img: 'upgrades/euro-3.png', nome: 'Fome Virtual Coletiva', desc: 'O chat finge que comeu a carga toda. Miadores de Madrugada x3 (de fome).', custo: 1e16, req: 2e15, efeito: { cargo: 'miador', mult: 3 } },
    { id: 'm_joon3', img: 'upgrades/joon-3.png', nome: 'Hidratação Nível Galão', desc: 'Bebeu um galão inteiro em live. Produção +20%.', custo: 6e16, req: 1e16, efeito: { global: 1.2 } },
    { id: 'm_stonks', icone: '📈', nome: 'Stonks?', desc: 'Executivos de Terno x3. A bolsa só sobe.', custo: 3e17, req: 6e16, efeito: { cargo: 'executivo', mult: 3 } },
    { id: 'm_bask2', img: 'upgrades/bask-2.png', nome: 'Passe Direto Pro Lixo', desc: 'Afiadores de Unhas x3.', custo: 2e18, req: 4e17, efeito: { cargo: 'unhas', mult: 3 } },
    { id: 'm_ching', img: 'upgrades/ching.png', nome: 'O Alerta Proibido', desc: 'O alerta tocou na hora errada. Gangue do Telhado x3.', custo: 1e19, req: 2e18, efeito: { cargo: 'telhado', mult: 3 } },
    { id: 'm_miojo4', img: 'upgrades/miojo-4.png', nome: 'O Spam Sonâmbulo', desc: 'A Nikk acorda, manda "Arthur Rebaixado" e volta a dormir. Produção +25%.', custo: 8e19, req: 1.5e19, efeito: { global: 1.25 } },
    { id: 'm_hangar2', img: 'upgrades/hangar-2.png', nome: 'Speedrun de Hangar (Sem Querer)', desc: 'Conselho dos Bigodes x3: já conhecem o mapa de olhos fechados.', custo: 5e20, req: 1e20, efeito: { cargo: 'conselho', mult: 3 } },
    { id: 'm_joon4', img: 'upgrades/joon-4.png', nome: 'O Tsunami da Hidratação', desc: 'O galão virou símbolo de resistência. Produção +25%.', custo: 4e21, req: 8e20, efeito: { global: 1.25 } },
    { id: 'm_trem2', img: 'upgrades/train-2.png', nome: 'Atropelamento Surpresa', desc: 'O clipe mais visto do ano. Gatos de Schrödinger x3: estavam e não estavam no trilho.', custo: 3e22, req: 6e21, efeito: { cargo: 'schrodinger', mult: 3 } },
    { id: 'm_loli', img: 'upgrades/loli-1.png', nome: 'Festinha no Meu Barraco (DJ Loli)', desc: 'Gatos Astronautas x3: a festa foi parar no espaço.', custo: 2e23, req: 4e22, efeito: { cargo: 'astronauta', mult: 3 } },
    { id: 'm_golpe', img: 'upgrades/golpe.png', nome: 'O Golpe da Música Trocada', desc: 'Cliques x10. Ninguém percebeu a troca.', custo: 1e24, req: 2e23, efeito: { clique: 10 } },
    { id: 'm_miojo5', img: 'upgrades/miojo-5.png', nome: 'O Despertar da Nikk', desc: 'O caos perfeito. Produção +30%.', custo: 1e25, req: 2e24, efeito: { global: 1.3 } },
    { id: 'm_careca', img: 'upgrades/careca.png', nome: 'A Maldição do Arthur Careca', desc: '"Ele não é real, ele não pode te atacar." Divindades Felinas x3.', custo: 1e26, req: 2e25, efeito: { cargo: 'bastet', mult: 3 } },
    { id: 'm_conseguiu', icone: '🎉', nome: '"A GENTE CONSEGUIU!!!!"', desc: 'Produção +30%.', custo: 1e28, req: 2e27, efeito: { global: 1.3 } },
    { id: 'm_calma', icone: '😌', nome: '"Calma, Tá Tudo Sob Controle"', desc: 'Produção +35%.', custo: 1e31, req: 2e30, efeito: { global: 1.35 } },
    { id: 'm_creebinho', icone: '🧸', nome: 'O Creebinho Eterno', desc: 'O ursinho que está desde o começo. Produção +50%.', custo: 1e34, req: 2e33, efeito: { global: 1.5 } }
];

// ---------- EFEITOS DA BORBOLETA ----------
// peso: chance no sorteio · negra: só na Borboleta Negra · ruim: efeito negativo
const EFEITOS_BORBOLETA = [
    { id: 'ronronada', peso: 45, pesoNegra: 25, titulo: '😸 Ronronada!', texto: 'Produção x6 por 70 segundos.', tipo: 'buff', pps: 6, dur: 70 },
    { id: 'fornada', peso: 40, pesoNegra: 18, titulo: '🍞 Fornada!', texto: 'Uma fornada inteira de pãezinhos!', tipo: 'fornada' },
    { id: 'patada', peso: 4, pesoNegra: 8, titulo: '🐾 Patada Lendária!', texto: 'Cliques x555 por 12 segundos. CLICA!', tipo: 'buff', clique: 555, dur: 12 },
    { id: 'zoomies', peso: 6, pesoNegra: 8, titulo: '💨 Zoomies!', texto: 'Um cargo enlouqueceu: +8% de produção por unidade dele, por 30 segundos.', tipo: 'zoomies', dur: 30 },
    { id: 'novelo', peso: 3, pesoNegra: 4, titulo: '🧶 Novelo Desenrolado!', texto: 'Uma corrente de pãezinhos: cada elo vale mais.', tipo: 'novelo' },
    { id: 'revoada', peso: 2, pesoNegra: 3, titulo: '🦋 Revoada!', texto: 'Borboletinhas por todo lado! Clique nelas.', tipo: 'revoada', dur: 20 },
    { id: 'setevidas', peso: 0, pesoNegra: 4, titulo: '🐈‍⬛ Sorte de Gato Preto!', texto: 'Produção x17 por 27 segundos.', tipo: 'buff', pps: 17, dur: 27 },
    { id: 'boladepelo', peso: 0, pesoNegra: 20, ruim: true, titulo: '😾 Bola de Pelo...', texto: 'O gatinho engasgou. Produção pela metade por 60 segundos.', tipo: 'buff', pps: 0.5, dur: 60 },
    { id: 'arranhao', peso: 0, pesoNegra: 10, ruim: true, titulo: '💢 Arranhão!', texto: 'Ele derrubou o pote de pãezinhos.', tipo: 'perda' }
];

// ---------- ARRANHADOR CELESTIAL (árvore de prestígio) ----------
// col: coluna (galho) · lin: altura na árvore (0 = base) · req: nós necessários
// efeito: chave usada no jogo · valor: força
const GALHOS = [
    { id: 'producao', nome: 'Produção', icone: '🍞' },
    { id: 'patinha', nome: 'Patinha', icone: '🐾' },
    { id: 'borboleta', nome: 'Borboleta', icone: '🦋' },
    { id: 'base', nome: '', icone: '' },
    { id: 'soneca', nome: 'Soneca', icone: '💤' },
    { id: 'economia', nome: 'Economia', icone: '💰' },
    { id: 'cestinha', nome: 'Cestinha', icone: '🧺' }
];
const ARRANHADOR = [
    { id: 'raiz', col: 3, lin: 0, icone: '🐱', nome: 'Primeira Vida', desc: 'O começo da árvore. Libera os sete galhos do Arranhador.', custo: 1, efeito: 'nada' },
    // --- Produção ---
    { id: 'pr1', col: 0, lin: 1, req: ['raiz'], icone: '🍞', nome: 'Massa Celestial', desc: 'Produção +5%.', custo: 3, efeito: 'pps', valor: 0.05 },
    { id: 'pr2', col: 0, lin: 2, req: ['pr1'], icone: '〰️', nome: 'Bigode Bem Penteado', desc: 'Cada Bigode dá +1,2% (antes: +1%).', custo: 15, efeito: 'bigode', valor: 0.012 },
    { id: 'pr3', col: 0, lin: 3, req: ['pr2'], icone: '🥖', nome: 'Fermento Eterno', desc: 'Produção +10%.', custo: 77, efeito: 'pps', valor: 0.10 },
    { id: 'pr4', col: 0, lin: 4, req: ['pr3'], icone: '〰️', nome: 'Bigode Encerado', desc: 'Cada Bigode dá +1,5%.', custo: 300, efeito: 'bigode', valor: 0.015 },
    { id: 'pr5', col: 0, lin: 5, req: ['pr4'], icone: '🎂', nome: 'Herança do Gatinho', desc: 'Cada vida começa com 7 minutos da produção da vida anterior (no máximo).', custo: 777, efeito: 'heranca', valor: 420 },
    { id: 'pr6', col: 0, lin: 6, req: ['pr5'], icone: '🥐', nome: 'Forno das Estrelas', desc: 'Produção +15%.', custo: 3000, efeito: 'pps', valor: 0.15 },
    { id: 'pr7', col: 0, lin: 7, req: ['pr6'], icone: '〰️', nome: 'Bigode de Ouro', desc: 'Cada Bigode dá +2%.', custo: 15000, efeito: 'bigode', valor: 0.02 },
    { id: 'pr8', col: 0, lin: 8, req: ['pr7'], icone: '🍰', nome: 'Receita Secreta', desc: 'Receitas de Pãozinho rendem 25% mais.', custo: 77777, efeito: 'receitas', valor: 1.25 },
    { id: 'pr9', col: 0, lin: 9, req: ['pr8'], icone: '〰️', nome: 'Bigode Cósmico', desc: 'Cada Bigode dá +2,5%.', custo: 7.77e5, efeito: 'bigode', valor: 0.025 },
    // --- Patinha ---
    { id: 'pa1', col: 1, lin: 1, req: ['raiz'], icone: '🐾', nome: 'Patinha Celestial', desc: 'Cliques +25%.', custo: 3, efeito: 'clique', valor: 0.25 },
    { id: 'pa2', col: 1, lin: 2, req: ['pa1'], icone: '🔥', nome: 'Combo Ronronado', desc: 'O combo de amassadas vai até x3 (antes: x2).', custo: 15, efeito: 'combo', valor: 3 },
    { id: 'pa3', col: 1, lin: 3, req: ['pa2'], icone: '⚡', nome: 'Amassada Dupla', desc: '7% de chance de cada clique contar duas vezes.', custo: 77, efeito: 'dupla', valor: 0.07 },
    { id: 'pa4', col: 1, lin: 4, req: ['pa3'], icone: '👆', nome: 'Patinha Sincronizada', desc: 'Cada clique ganha +1% da produção.', custo: 300, efeito: 'cliquePps', valor: 0.01 },
    { id: 'pa5', col: 1, lin: 5, req: ['pa4'], icone: '⏱️', nome: 'Fôlego de Gato', desc: 'O combo demora o dobro para esfriar.', custo: 1500, efeito: 'comboLento', valor: 2 },
    { id: 'pa6', col: 1, lin: 6, req: ['pa5'], icone: '🔥', nome: 'Combo Lendário', desc: 'O combo vai até x5.', custo: 7777, efeito: 'combo', valor: 5 },
    { id: 'pa7', col: 1, lin: 7, req: ['pa6'], icone: '⚡', nome: 'Amassada Tripla', desc: 'Amassada Dupla: chance vira 15% e pode contar 3 vezes.', custo: 40000, efeito: 'dupla', valor: 0.15 },
    { id: 'pa8', col: 1, lin: 8, req: ['pa7'], icone: '✋', nome: 'Pata da Bastet', desc: 'Cliques x3.', custo: 3e5, efeito: 'cliqueMult', valor: 3 },
    // --- Borboleta ---
    { id: 'bo1', col: 2, lin: 1, req: ['raiz'], icone: '🦋', nome: 'Cheiro de Flor', desc: 'A Borboleta Dourada aparece 15% mais vezes.', custo: 7, efeito: 'freq', valor: 1.15 },
    { id: 'bo2', col: 2, lin: 2, req: ['bo1'], icone: '⏳', nome: 'Asas Pesadas', desc: 'A Borboleta fica o dobro do tempo na tela.', custo: 30, efeito: 'vida', valor: 2 },
    { id: 'bo3', col: 2, lin: 3, req: ['bo2'], icone: '✨', nome: 'Pó Dourado', desc: 'Os efeitos da Borboleta duram 25% mais.', custo: 150, efeito: 'dur', valor: 1.25 },
    { id: 'bo4', col: 2, lin: 4, req: ['bo3'], icone: '🌺', nome: 'Primavera Eterna', desc: 'A Borboleta aparece 15% mais vezes.', custo: 777, efeito: 'freq', valor: 1.15 },
    { id: 'bo5', col: 2, lin: 5, req: ['bo4'], icone: '🦋', nome: 'Revoada Frequente', desc: 'A Revoada fica 3x mais comum.', custo: 4000, efeito: 'revoada', valor: 3 },
    { id: 'bo6', col: 2, lin: 6, req: ['bo5'], icone: '👯', nome: 'Borboletas Gêmeas', desc: '7% de chance de aparecer uma segunda borboleta junto.', custo: 20000, efeito: 'gemea', valor: 0.07 },
    { id: 'bo7', col: 2, lin: 7, req: ['bo6'], icone: '✨', nome: 'Pó de Estrela', desc: 'Os efeitos da Borboleta duram mais 25%.', custo: 1e5, efeito: 'dur', valor: 1.25 },
    { id: 'bo8', col: 2, lin: 8, req: ['bo7'], icone: '🌟', nome: 'A Borboleta Desperta', desc: 'Ronronada vira x8 e Fornada rende 50% mais.', custo: 7.77e5, efeito: 'borbForte', valor: 1 },
    // --- Base (tronco) ---
    { id: 'tr1', col: 3, lin: 2, req: ['pr1', 'pa1', 'bo1'], icone: '🐈', nome: 'Segunda Vida', desc: 'Produção +7% e cliques +7%.', custo: 49, efeito: 'ppsClique', valor: 0.07 },
    { id: 'tr2', col: 3, lin: 4, req: ['tr1'], icone: '🐈', nome: 'Terceira Vida', desc: 'Ronrom (conquistas) rende 10% mais.', custo: 777, efeito: 'ronrom', valor: 1.1 },
    { id: 'tr3', col: 3, lin: 6, req: ['tr2'], icone: '🐈', nome: 'Quinta Vida', desc: 'Ronrom rende mais 15%.', custo: 7777, efeito: 'ronrom', valor: 1.15 },
    { id: 'tr4', col: 3, lin: 8, req: ['tr3'], icone: '🐈‍⬛', nome: 'Gato das Sete Vidas', desc: 'Produção +77%.', custo: 7.77e5, efeito: 'pps', valor: 0.77 },
    { id: 'tr5', col: 3, lin: 10, req: ['tr4', 'pr9', 'pa8', 'bo8', 'so8', 'ec8', 'ce7'], icone: '🌌', nome: 'Bastet Desperta', desc: 'Cada Bigode conta como dois para a produção.', custo: 7.77e6, efeito: 'bastet', valor: 2 },
    // --- Soneca (offline) ---
    { id: 'so1', col: 4, lin: 1, req: ['raiz'], icone: '💤', nome: 'Soneca Leve', desc: 'Fora do jogo, ganha 25% da produção (antes: 10%).', custo: 3, efeito: 'offline', valor: 0.25 },
    { id: 'so2', col: 4, lin: 2, req: ['so1'], icone: '🛏️', nome: 'Cama Macia', desc: 'Fora do jogo, ganha 40%.', custo: 15, efeito: 'offline', valor: 0.40 },
    { id: 'so3', col: 4, lin: 3, req: ['so2'], icone: '🌙', nome: 'Noite Inteira', desc: 'Conta até 3 dias fora (antes: 24 h).', custo: 77, efeito: 'offlineHoras', valor: 72 },
    { id: 'so4', col: 4, lin: 4, req: ['so3'], icone: '😴', nome: 'Sono Profundo', desc: 'Fora do jogo, ganha 55%.', custo: 300, efeito: 'offline', valor: 0.55 },
    { id: 'so5', col: 4, lin: 5, req: ['so4'], icone: '🧸', nome: 'Abraçado no Creebinho', desc: 'Fora do jogo, ganha 70%.', custo: 1500, efeito: 'offline', valor: 0.70 },
    { id: 'so6', col: 4, lin: 6, req: ['so5'], icone: '📅', nome: 'Férias Felinas', desc: 'Conta até 7 dias fora.', custo: 7777, efeito: 'offlineHoras', valor: 168 },
    { id: 'so7', col: 4, lin: 7, req: ['so6'], icone: '💭', nome: 'Sonho Produtivo', desc: 'Fora do jogo, ganha 80%.', custo: 40000, efeito: 'offline', valor: 0.80 },
    { id: 'so8', col: 4, lin: 8, req: ['so7'], icone: '🌌', nome: 'Hibernação Cósmica', desc: 'Fora do jogo, ganha 90%.', custo: 2e5, efeito: 'offline', valor: 0.90 },
    // --- Economia ---
    { id: 'ec1', col: 5, lin: 1, req: ['raiz'], icone: '🏷️', nome: 'Desconto de Gatinho', desc: 'Cargos 5% mais baratos.', custo: 7, efeito: 'descCargo', valor: 0.05 },
    { id: 'ec2', col: 5, lin: 2, req: ['ec1'], icone: '🤝', nome: 'Revenda Honesta', desc: 'Vender devolve 50% (antes: 35%).', custo: 15, efeito: 'venda', valor: 0.50 },
    { id: 'ec3', col: 5, lin: 3, req: ['ec2'], icone: '📜', nome: 'Cupom de Upgrade', desc: 'Upgrades 5% mais baratos.', custo: 77, efeito: 'descUpg', valor: 0.05 },
    { id: 'ec4', col: 5, lin: 4, req: ['ec3'], icone: '🏷️', nome: 'Cliente VIP', desc: 'Cargos 10% mais baratos.', custo: 777, efeito: 'descCargo', valor: 0.10 },
    { id: 'ec5', col: 5, lin: 5, req: ['ec4'], icone: '📜', nome: 'Contrato Vitalício', desc: 'Upgrades 10% mais baratos.', custo: 3000, efeito: 'descUpg', valor: 0.10 },
    { id: 'ec6', col: 5, lin: 6, req: ['ec5'], icone: '💰', nome: 'Revenda Premium', desc: 'Vender devolve 60%.', custo: 15000, efeito: 'venda', valor: 0.60 },
    { id: 'ec7', col: 5, lin: 7, req: ['ec6'], icone: '🏷️', nome: 'Sócio do Servidor', desc: 'Cargos 15% mais baratos.', custo: 77777, efeito: 'descCargo', valor: 0.15 },
    { id: 'ec8', col: 5, lin: 8, req: ['ec7'], icone: '📜', nome: 'Dono da Padaria', desc: 'Upgrades 15% mais baratos.', custo: 4e5, efeito: 'descUpg', valor: 0.15 },
    // --- Cestinha (começo da vida) ---
    { id: 'ce1', col: 6, lin: 1, req: ['raiz'], icone: '🧺', nome: 'Cestinha de Boas-Vindas', desc: 'Cada vida começa com 10 Amassadores.', custo: 7, efeito: 'cesta', valor: 1 },
    { id: 'ce2', col: 6, lin: 2, req: ['ce1'], icone: '🧺', nome: 'Cestinha Recheada', desc: 'Começa também com 10 Ronronadores e 5 Derrubadores.', custo: 30, efeito: 'cesta', valor: 2 },
    { id: 'ce3', col: 6, lin: 3, req: ['ce2'], icone: '🎁', nome: 'Kit de Patinhas', desc: 'As 3 primeiras Patinhas já vêm compradas.', custo: 150, efeito: 'kitPatinhas', valor: 1 },
    { id: 'ce4', col: 6, lin: 4, req: ['ce3'], icone: '🧺', nome: 'Cestão de Natal', desc: 'Começa com 25 de cada um dos 5 primeiros cargos.', custo: 777, efeito: 'cesta', valor: 3 },
    { id: 'ce5', col: 6, lin: 5, req: ['ce4'], icone: '🎁', nome: 'Carreira Garantida', desc: 'O 1º nível de upgrade de cada cargo já vem comprado.', custo: 4000, efeito: 'kitNivel', valor: 1 },
    { id: 'ce6', col: 6, lin: 6, req: ['ce5'], icone: '🧺', nome: 'Cesta do Executivo', desc: 'Começa com 50 de cada um dos 8 primeiros cargos.', custo: 30000, efeito: 'cesta', valor: 4 },
    { id: 'ce7', col: 6, lin: 7, req: ['ce6'], icone: '🍀', nome: 'Pata de Coelho', desc: 'Conquistas secretas ficam visíveis (com dica) e Ronrom +10%.', custo: 2e5, efeito: 'ronrom', valor: 1.1 }
];

// ---------- NOTÍCIAS (letreiro do Plantão Amassa Pãozinho) ----------
// min: só aparece depois de produzir esse tanto no total
const NOTICIAS = [
    { t: 'Gatinho de Terno é visto amassando pãozinho na coberta nova. Coberta não quis comentar.' },
    { t: 'Servidor Amassa Pãozinho bate recorde de ronrons por minuto.' },
    { t: 'Copo cai da mesa pela 47ª vez hoje. Derrubador: "foi a gravidade".' },
    { t: 'Pontinho vermelho continua foragido. Caçadores prometem não desistir.' },
    { t: 'Pesquisa: 9 em cada 10 gatos preferem a caixa ao presente.' },
    { t: 'Arthur anuncia live às 20h. Fontes confirmam: 20h47.' },
    { t: 'Nikk derruba o miojo pela 7ª vez. Derrubadores de Copo pedem crédito.' },
    { t: 'Creebinho visto sorrindo na estante. Ninguém sabe se ele piscou.' },
    { t: 'Chat pergunta "Lion, cadê o trem?". O trem não respondeu.' },
    { t: 'Borboleta Dourada é vista voando perto da janela. Espiões em alerta.' },
    { t: 'Gato senta no teclado e envia "çççççççç" para o grupo da família.', min: 1e4 },
    { t: 'Padaria local reclama de concorrência desleal de gatos.', min: 1e5 },
    { t: 'Sofá da sala é declarado perda total. Afiadores negam envolvimento.', min: 1e6 },
    { t: 'Corredores das 3 da manhã quebram recorde de velocidade no corredor.', min: 1e7 },
    { t: 'Fiscal da Caixa aprova caixa de geladeira: "espaçosa, recomendo".', min: 1e8 },
    { t: 'Preço do sachê dispara. Ladrões de Sachê: "não fomos nós".', min: 1e9 },
    { t: 'Economistas tentam explicar como pãezinhos viraram a moeda oficial do servidor.', min: 1e10 },
    { t: 'Vizinhos relatam miados coordenados às 4h. "Parecia um coral."', min: 1e11 },
    { t: 'Gato de terno fecha acordo bilionário com uma única piscada lenta.', min: 1e12 },
    { t: 'Telhados da cidade agora exigem senha para entrar.', min: 1e13 },
    { t: 'Cientistas abrem a caixa do Schrödinger. O gato estava amassando pãozinho.', min: 1e15 },
    { t: 'NASA confirma: pegadas de patinha encontradas em Marte.', min: 1e17 },
    { t: 'Astrônomos descobrem galáxia em formato de pãozinho.', min: 1e19 },
    { t: 'Templos antigos tinham estátuas de gatos. Agora sabemos por quê.', min: 1e21 },
    { t: 'O universo inteiro passa a ronronar em uníssono. Físicos: "faz sentido".', min: 1e24 },
    { t: 'Pãezinhos agora ocupam 40% da massa do universo observável.', min: 1e27 }
];

// ---------- CHAT DO SERVIDOR (mensagens simuladas) ----------
// nomes: [apelido, cor, selo]
const CHAT = {
    nomes: [
        ['Nikk', '#ff6fa5', '🛍️'], ['Joon', '#6fc3ff', '👑'], ['Shiro', '#d0d0ff', '👑'], ['Lyan', '#8affc1', ''], ['Natzu', '#ffb36b', ''],
        ['Custer', '#c78bff', ''], ['Talles 60+33', '#4fd6d0', ''], ['Jacão', '#ffd86b', '🔨'], ['lurker_misterioso', '#888', ''], ['amassadora_oficial', '#ff4d6d', '🐾'],
        ['ronrom_master', '#5be37d', '😽'], ['caiu_na_lava', '#ff8a3d', ''], ['berry_alan', '#7ab8ff', ''], ['gato_de_pijama', '#3ee08f', ''],
        ['sub_de_2019', '#f5c542', '👑'], ['miau_miau_miau', '#a0a0a0', '']
    ],
    geral: [
        'miau', 'KEKW', 'F', 'amassa pãozinho!!', 'ronrom ronrom', 'cadê o sachê?', 'derrubou o copo de novo', 'o gatinho de terno é muito chique',
        'piscada lenta pra vocês', 'mrrrp?', 'clica na borboleta!!', 'é nós', 'oloko', 'stonks?', 'foi quase', 'que patinha rápida',
        'meu gato tá olhando pra parede', 'ele tá de gravata kkkkk', 'pão quentinho', 'zoomies às 3h confirmado', 'o laser fugiu',
        'cadê o trem?', 'o miojo tá seguro?', 'boa noite servidor', 'primeira vez aqui', 'quero um terno desse', 'gatinho mais elegante do brasil'
    ],
    sobre: ['{n} {p}? tá rico hein', 'quero ser {p} também', 'contrata mais {p}', '{p} carregando o servidor', 'só {n} {p}? pobre KEKW', '{p} é o melhor investimento'],
    reacoes: {
        ronronada: ['RONRONADA 😸', 'tá ronronando forte', 'ronrom em 4k', 'MOTORZINHO LIGADO'],
        fornada: ['FORNADA!! 🍞', 'cheiro de pão quente', 'stonks 📈', 'padaria aberta'],
        patada: ['PATADA LENDÁRIA', 'CLICA CLICA CLICA', 'amassa amassa amassa', 'TODO MUNDO CLICANDO'],
        zoomies: ['ZOOMIES 💨', 'corre corre corre', 'derrapou na curva kkkk'],
        novelo: ['o novelo!!', 'desenrolando...', 'não para não para'],
        revoada: ['REVOADA 🦋🦋🦋', 'quanta borboleta', 'pega todas!'],
        setevidas: ['GATO PRETO DA SORTE', 'que sorte!!', 'gato preto é amor'],
        boladepelo: ['eca bola de pelo', 'F', 'tadinho do gatinho'],
        arranhao: ['ele derrubou tudo', 'F no chat', 'arranhou mesmo'],
        perdeu: ['a borboleta fugiu...', 'foi quase', 'perdeu a dourada KEKW'],
        clique: ['que patinha rápida', 'vai quebrar o mouse', 'amassando igual maluco']
    }
};

/* =====================================================================
   GERAÇÃO AUTOMÁTICA (upgrades por nível, parcerias, receitas, conquistas)
   ===================================================================== */
const CARGO = Object.fromEntries(CARGOS.map((c, i) => [c.id, Object.assign(c, { ordem: i })]));

function gerarMelhorias() {
    const L = [];
    // 1) níveis de cada cargo
    CARGOS.forEach(c => c.niveis.forEach((nome, n) => {
        const N = NIVEIS_CARGO[n];
        L.push({ id: `${c.id}_${n + 1}`, grupo: 'cargo', icone: c.icone, cor: CORES_NIVEL[n], nivel: n + 1, nome,
            desc: `${c.plural} produzem o dobro.`, custo: c.custo * N.mult, efeito: { cargo: c.id, mult: 2 }, req: { cargo: c.id, qtd: N.req } });
    }));
    // 2) treinados pelos Amassadores
    CARGOS.slice(1).forEach(c => L.push({ id: `${c.id}_treino`, grupo: 'treino', icone: c.icone, cor: '#ffb86b', marca: '🐾',
        nome: `${c.plural} Treinados pelos Amassadores`, desc: `${c.plural} ganham +1% de produção para cada 5 Amassadores de Pãozinho.`,
        custo: c.custo * 150, efeito: { treino: c.id }, req: { cargo: c.id, qtd: 15, cargo2: 'amassador', qtd2: 1 } }));
    // 3) parcerias (2 níveis)
    PARCERIAS.forEach(([cima, baixo, n1, n2, piada], i) => [n1, n2].forEach((nome, k) => {
        const A = CARGO[cima], B = CARGO[baixo], qtd = k ? 75 : 15;
        L.push({ id: `parc_${i}_${k + 1}`, grupo: 'parceria', icone: A.icone, icone2: B.icone, cor: k ? '#b48cff' : '#5fb4ff', nome,
            desc: `${A.plural} ganham +1% de produção por ${B.nome}. ${B.plural} ganham +0,02% por ${A.nome}. ${piada}`,
            custo: A.custo * (k ? 6e4 : 60), efeito: { parceria: [cima, baixo] }, req: { cargo: cima, qtd, cargo2: baixo, qtd2: qtd } });
    }));
    // 4) patinhas
    PATINHAS.forEach(p => L.push({ id: p.id, grupo: 'patinha', icone: p.icone, cor: '#ff9db0', nome: p.nome, desc: p.desc, custo: p.custo,
        efeito: { clique: p.mult }, req: { cliques: p.reqCliques } }));
    PATINHAS_PPS.forEach((nome, k) => L.push({ id: `patpps_${k + 1}`, grupo: 'patinha', icone: '🐾', cor: CORES_NIVEL[Math.min(k, 12)], nivel: k + 1, nome,
        desc: 'Cada clique ganha +1% da sua produção por segundo.', custo: 5e4 * Math.pow(100, k), efeito: { cliquePps: 0.01 }, req: { paesClique: 1e3 * Math.pow(100, k) } }));
    // 5) receitas
    RECEITAS.forEach((nome, k) => {
        const pct = k < 10 ? 3 + Math.floor(k / 2) : k < 25 ? 8 + Math.floor((k - 10) / 3) : 13 + Math.floor((k - 25) / 5);
        const custo = 1e5 * Math.pow(6.5, k);
        L.push({ id: `rec_${k + 1}`, grupo: 'receita', icone: '🍞', cor: CORES_NIVEL[Math.min(Math.floor(k / 3), 12)], nome,
            desc: `Produção +${pct}%.`, custo, efeito: { receita: pct / 100 }, req: { run: custo / 4 } });
    });
    // 6) coleiras
    COLEIRAS.forEach(([nome, pct], k) => L.push({ id: `col_${k + 1}`, grupo: 'coleira', icone: k >= 9 ? '👔' : '📿', cor: CORES_NIVEL[k], nome,
        desc: `Cada Ronrom (conquista) dá +${String(pct).replace('.', ',')}% de produção.`, custo: 9e3 * Math.pow(1000, k), efeito: { coleira: pct / 100 },
        req: { conquistas: [5, 15, 30, 50, 75, 100, 130, 160, 190, 220, 250, 280][k] } }));
    // 7) borboleta
    UPG_BORBOLETA.forEach(b => L.push({ id: b.id, grupo: 'borboleta', icone: b.icone, cor: '#ffd84a', nome: b.nome, desc: b.desc, custo: b.custo,
        efeito: { borb: b.efeito, valor: b.valor }, req: { borboletas: b.req } }));
    // 8) momentos da live
    MOMENTOS.forEach(m => L.push({ id: m.id, grupo: 'momento', icone: m.icone, img: m.img, cor: '#fd0041', nome: m.nome, desc: m.desc, custo: m.custo,
        efeito: m.efeito, req: { run: m.req } }));
    return L;
}

function gerarConquistas() {
    const L = [];
    const nomesTotal = ['Primeira Fornada', 'Padaria de Bairro', 'Cheirinho de Pão', 'Padaria Famosa', 'Rede de Padarias', 'Fábrica de Pão', 'Pão Para a Cidade', 'Pão Para o País', 'Pão Para o Planeta',
        'Chuva de Pãezinhos', 'Oceano de Massa', 'Continente de Pão', 'Planeta Pãozinho', 'Sistema Solar Assado', 'Galáxia Crocante', 'Universo Fermentado', 'Multiverso de Migalhas', 'Pão Além do Tempo',
        'A Última Fornada', 'O Infinito Tem Cheiro de Pão', 'Mais Pão Que Átomos', 'Pãozinho Absoluto'];
    nomesTotal.forEach((nome, k) => { const v = Math.pow(10, 3 + k * 3); L.push({ id: `tot_${k}`, grupo: 'Pãezinhos', icone: '🍞', nome, desc: `Produza ${dePaes(v)} no total.`, cond: { total: v } }); });
    const nomesPps = ['Forninho Ligado', 'Pão Por Segundo', 'Esteira de Pão', 'Fornada Contínua', 'Padaria 24 Horas', 'Linha de Produção', 'Fábrica Automática', 'Indústria Ronronante', 'Produção em Massa',
        'Pão em Tempo Real', 'Tsunami de Massa', 'Fornalha Estelar', 'Pão Por Nanossegundo', 'Fluxo Infinito', 'Cachoeira Cósmica', 'Big Bang Diário', 'Velocidade de Dobra', 'Além da Física'];
    nomesPps.forEach((nome, k) => { const v = Math.pow(10, k * 1.5 + 0); const vv = Number(v.toPrecision(1)); L.push({ id: `pps_${k}`, grupo: 'Produção', icone: '⚡', nome, desc: `Chegue a ${dePaes(vv)} por segundo.`, cond: { pps: vv } }); });
    const titulos = [[1, 'Contratado'], [50, 'Equipe'], [100, 'Departamento'], [150, 'Filial'], [200, 'Multinacional'], [300, 'Monopólio'], [400, 'Império'], [500, 'Dimensão Própria']];
    CARGOS.forEach(c => titulos.forEach(([q, t]) => L.push({ id: `c_${c.id}_${q}`, grupo: 'Cargos', icone: c.icone, nome: `${c.plural}: ${t}`, desc: `Tenha ${q} ${q === 1 ? c.nome : c.plural}.`, cond: { cargo: c.id, qtd: q } })));
    const nomesCliques = ['Primeira Amassada', 'Patinha Dedicada', 'Amassador Amador', 'Amassador Profissional', 'Mestre da Amassada', 'Pata de Aço', 'Lenda da Coberta', 'A Patinha Imortal'];
    [1, 100, 1000, 5000, 20000, 50000, 100000, 250000].forEach((v, k) => L.push({ id: `cli_${k}`, grupo: 'Cliques', icone: '🐾', nome: nomesCliques[k], desc: `Clique ${fmtCurto(v)} vezes no Gatinho.`, cond: { cliques: v } }));
    const nomesPc = ['Pão Feito à Mão', 'Artesão', 'Padeiro de Mão Cheia', 'Mãos de Ouro', 'Patas Milionárias', 'Patada Bilionária', 'Patinha Trilionária', 'Mãos Cósmicas', 'Patinha Divina', 'Amassada Infinita', 'A Patinha Absoluta', 'O Toque de Midas Felino'];
    nomesPc.forEach((nome, k) => { const v = Math.pow(10, 3 + k * 3); L.push({ id: `pc_${k}`, grupo: 'Cliques', icone: '✋', nome, desc: `Ganhe ${dePaes(v)} só clicando.`, cond: { paesClique: v } }); });
    const nomesBorb = ['Olha, Uma Borboleta!', 'Caçador de Borboletas', 'Colecionador', 'Rede Profissional', 'Borboletário', 'Amigo das Borboletas', 'Rei das Borboletas', 'A Borboleta É Você'];
    [1, 7, 27, 77, 177, 377, 777, 1777].forEach((v, k) => L.push({ id: `bor_${k}`, grupo: 'Borboleta', icone: '🦋', nome: nomesBorb[k], desc: `Clique em ${v} Borboleta${v > 1 ? 's' : ''} Dourada${v > 1 ? 's' : ''}.`, cond: { borboletas: v } }));
    const nomesUpg = ['Primeira Compra', 'Colecionador de Upgrades', 'Upgrade Viciado', 'Loja Inteira', 'Nada Mais a Comprar?', 'Catálogo Completo'];
    [1, 25, 75, 150, 250, 350].forEach((v, k) => L.push({ id: `upg_${k}`, grupo: 'Upgrades', icone: '⬆️', nome: nomesUpg[k], desc: `Compre ${v} upgrades.`, cond: { upgrades: v } }));
    const nomesCargosTot = ['Servidor Aberto', 'Comunidade', 'Servidor Lotado', 'Metrópole Felina', 'Nação dos Gatos', 'Civilização Felina', 'Império Amassa Pãozinho'];
    [10, 100, 500, 1000, 2000, 4000, 7000].forEach((v, k) => L.push({ id: `ct_${k}`, grupo: 'Cargos', icone: '🏠', nome: nomesCargosTot[k], desc: `Tenha ${fmtCurto(v)} cargos no total.`, cond: { cargosTotal: v } }));
    L.push({ id: 'todos_cargos', grupo: 'Cargos', icone: '🌈', nome: 'Um de Cada', desc: 'Tenha pelo menos 1 de cada cargo.', cond: { umDeCada: 1 } });
    const nomesVidas = ['Primeira Vida Gasta', 'Segunda Chance', 'Vida Número Três', 'Sete Vidas!', 'Gato Veterano', '49 Vidas (7×7)', 'Imortal', 'Gato Eterno'];
    [1, 2, 3, 7, 15, 49, 100, 343].forEach((v, k) => L.push({ id: `vid_${k}`, grupo: 'Sete Vidas', icone: '🐈‍⬛', nome: nomesVidas[k], desc: `Renasça ${v} ${v > 1 ? 'vezes' : 'vez'}.`, cond: { vidas: v } }));
    const nomesBig = ['Primeiro Bigode', 'Bigodinho', 'Bigode Respeitável', 'Bigode de Barão', 'Bigode Lendário', 'Bigode Cósmico', 'Bigode Infinito'];
    [1, 10, 100, 1000, 1e4, 1e5, 1e6].forEach((v, k) => L.push({ id: `big_${k}`, grupo: 'Sete Vidas', icone: '〰️', nome: nomesBig[k], desc: `Tenha ${fmtCurto(v)} Bigodes no total.`, cond: { bigodes: v } }));
    // secretas
    const sec = [
        ['vendeu_tudo', '🙀', 'Liquidação Total', 'Venda todos os seus cargos de uma vez (tendo pelo menos 50).', 'Às vezes é preciso recomeçar...'],
        ['bola_pelo', '😾', 'Engasgou', 'Pegue uma Bola de Pelo da Borboleta Negra.', 'Nem toda borboleta é dourada.'],
        ['perdeu7', '💨', 'Ela Fugiu de Novo', 'Deixe 7 Borboletas Douradas fugirem.', 'Ela não espera para sempre.'],
        ['ronronada_patada', '💥', 'Jackpot Felino', 'Tenha Ronronada e Patada Lendária ativas ao mesmo tempo.', 'Dois efeitos ao mesmo tempo...'],
        ['parado', '😴', 'Soneca no Teclado', 'Fique 1 hora sem clicar no Gatinho (com o jogo aberto).', 'Gatos dormem muito.'],
        ['novelo10', '🧶', 'Novelo Sem Fim', 'Chegue a 10 elos no Novelo Desenrolado.', 'Uma corrente longa...'],
        ['revoada30', '🦋', 'Rede de Ouro', 'Pegue 30 borboletinhas em uma Revoada.', 'Muitas asas ao mesmo tempo.'],
        ['combo_max', '🔥', 'Patinhas em Chamas', 'Chegue ao combo máximo.', 'Clique, clique, clique.'],
        ['nome_gato', '🎩', 'Gato Que Se Preze', 'Dê um nome para a sua padaria.', 'Toda padaria tem nome.'],
        ['clicou_real', '📸', 'O Original', 'Encontre o Gatinho de Terno de verdade.', 'Talvez nas estatísticas...'],
        ['meia_noite', '🌙', 'Miado da Meia-Noite', 'Esteja jogando à meia-noite.', 'Uma hora especial.'],
        ['um_so', '☝️', 'Minimalista', 'Chegue a 1 milhão de pãezinhos produzidos tendo só Amassadores.', 'Menos é mais.'],
        ['sem_clique', '🙅', 'Mãos ao Alto', 'Produza 1 bilhão de pãezinhos numa vida com no máximo 15 cliques.', 'Quem precisa de patinha?'],
        ['miojo_buy', '🍜', 'F Pelo Miojo', 'Compre todos os upgrades do miojo da Nikk.', 'São cinco ao todo.'],
        ['arranhador_tudo', '🌌', 'O Topo do Arranhador', 'Compre todos os nós do Arranhador Celestial.', 'Lá no alto.']
    ];
    sec.forEach(([id, icone, nome, desc, dica]) => L.push({ id: `s_${id}`, grupo: 'Secretas', icone, nome, desc, dica, secreta: true, cond: { especial: id } }));
    return L;
}

function dePaes(v) { return `${fmtCurto(v)}${v >= 1e6 ? " de" : ""} pãezinhos`; }
// formato curto usado nos textos gerados
function fmtCurto(n) {
    const S = ['', ' mil', ' milhões', ' bilhões', ' trilhões', ' quatrilhões', ' quintilhões', ' sextilhões', ' septilhões', ' octilhões', ' nonilhões', ' decilhões', ' undecilhões', ' duodecilhões', ' tredecilhões', ' quatuordecilhões', ' quindecilhões', ' sexdecilhões', ' septendecilhões', ' octodecilhões', ' novendecilhões', ' vigintilhões'];
    if (n < 1000) return String(n);
    const e = Math.min(Math.floor(Math.log10(n) / 3), S.length - 1);
    let v = n / Math.pow(10, e * 3); v = Math.round(v * 10) / 10;
    let s = S[e]; if (v === 1 && e >= 2) s = s.replace('lhões', 'lhão');
    return `${String(v).replace('.', ',')}${s}`;
}

const MELHORIAS = gerarMelhorias();
const CONQUISTAS = gerarConquistas();
