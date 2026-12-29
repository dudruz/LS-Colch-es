// =====================================================================
// Conteúdo fixo das páginas de SEO: loja, cidades atendidas e guias.
// Editar aqui e rodar `node ferramentas/seo/gerar.mjs` (ou esperar o
// GitHub Action diário) para atualizar as páginas.
// =====================================================================

export const SITE = 'https://lscolchoes.com.br';

export const LOJA = {
  nome: 'LS Colchões',
  razao: 'LS COLCHOES LTDA',
  cnpj: '68.020.458/0001-46',
  rua: 'Av. Pref. João Daher, 1277, loja 3',
  bairro: 'Lundcéia',
  cidade: 'Lagoa Santa',
  uf: 'MG',
  cep: '33239-050',
  telefone: '+55 31 97180-1487',
  instagram: 'https://instagram.com/ls_colchoes',
  perfilGoogle: 'https://g.page/r/CVqLJ9wR-j5eEAE/review',
  // Perfil da Empresa no Google: o mesmo do link de avaliação acima (CID e Place ID da ficha da loja)
  mapsCid: '6791140242736253786',
  placeId: 'ChIJOZOQMIl9pgARWosn3BH6Pl4',
  geo: { lat: -19.6339888, lng: -43.9018884 },
  horarios: [
    { dias: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], abre: '09:00', fecha: '19:00' },
    { dias: ['Saturday'], abre: '08:30', fecha: '13:00' }
  ]
};

/** Cidades da área de atendimento (as mesmas 20 do Perfil da Empresa no Google). */
export const AREA_ATENDIMENTO = [
  'Lagoa Santa', 'Vespasiano', 'Confins', 'São José da Lapa', 'Pedro Leopoldo', 'Santa Luzia', 'Jaboticatubas',
  'Matozinhos', 'Ribeirão das Neves', 'Belo Horizonte', 'Capim Branco', 'Prudente de Morais', 'Sabará',
  'Taquaraçu de Minas', 'Funilândia', 'Caeté', 'Contagem', 'Nova Lima', 'Sete Lagoas', 'Baldim'
];

// ---------------------------------------------------------------------
// Páginas de cidade. "km" = distância aproximada em linha reta até a loja.
// "sobre" precisa ser diferente em cada cidade (texto real, nada copiado).
// ---------------------------------------------------------------------
export const CIDADES = [
  {
    slug: 'vespasiano', nome: 'Vespasiano', km: 8,
    sobre: 'Vespasiano é vizinha de Lagoa Santa: a loja fica a uns 8 km, pela MG-010. Dá para passar no showroom no fim da tarde ou no sábado de manhã, deitar nos modelos e já sair com a entrega combinada.',
    // "extra" e "faq": texto exclusivo da cidade (o resto da página é igual em todas)
    extra: [
      'Quem procura cama box em Vespasiano costuma querer trocar a cama inteira de uma vez. Na LS você monta o conjunto na mesma medida: escolhe o colchão deitando nele e combina com uma base box comum ou com um box baú, que guarda edredons e roupa de cama embaixo.'
    ],
    faq: [
      ['Tem cama box para entregar em Vespasiano?', 'Tem. Você escolhe o colchão e a base (box comum ou box baú) na mesma medida, e o consultor combina a entrega em Vespasiano pelo WhatsApp, com frete e prazo informados antes de fechar.'],
      ['Vale a pena ir de Vespasiano até a loja?', 'São uns 8 km pela MG-010. Deitar nos modelos antes de decidir faz diferença, e no sábado a loja abre das 8h30 às 13h.']
    ]
  },
  {
    slug: 'confins', nome: 'Confins', km: 10,
    sobre: 'De Confins, a cidade do aeroporto, até o showroom são uns 10 km pela MG-010. É perto o bastante para testar os colchões com calma antes de decidir, sem precisar ir até BH.',
    extra: [
      'Para quem mora em Confins, a loja de colchões mais perto com showroom Ortobom fica em Lagoa Santa: colchões de molas ensacadas e de espuma do solteiro ao king, cama box e box baú, tudo montado para testar.'
    ],
    faq: [
      ['Onde comprar colchão perto de Confins?', 'A LS Colchões fica em Lagoa Santa, a uns 10 km de Confins pela MG-010, na Av. Pref. João Daher, 1277, loja 3. Dá para testar os modelos no showroom ou escolher pelo WhatsApp.']
    ]
  },
  {
    slug: 'sao-jose-da-lapa', nome: 'São José da Lapa', km: 10,
    sobre: 'São José da Lapa fica a uns 10 km da loja. Numa visita só ao showroom, com os modelos montados, dá para resolver tamanho, firmeza e base.'
  },
  {
    slug: 'pedro-leopoldo', nome: 'Pedro Leopoldo', km: 16,
    sobre: 'Pedro Leopoldo está a uns 16 km da loja. Para quem prefere resolver pelo celular, o consultor manda fotos, vídeos e medidas pelo WhatsApp e monta o orçamento sem você sair de casa.'
  },
  {
    slug: 'santa-luzia', nome: 'Santa Luzia', km: 17,
    sobre: 'De Santa Luzia até o showroom são uns 17 km. A LS já atende clientes da cidade e combina a entrega pelo WhatsApp, com o modelo e o tamanho conferidos antes.'
  },
  {
    slug: 'jaboticatubas', nome: 'Jaboticatubas', km: 20,
    sobre: 'Jaboticatubas, no caminho da Serra do Cipó, fica a uns 20 km da loja. Vale para casa e também para pousada ou casa de temporada: dá para montar um pedido com vários tamanhos de uma vez.'
  },
  {
    slug: 'matozinhos', nome: 'Matozinhos', km: 21,
    sobre: 'Matozinhos está a uns 21 km do showroom, e a LS já entrega para clientes da cidade. Se ficar na dúvida entre dois modelos, o consultor compara os dois por vídeo antes de você vir à loja.'
  },
  {
    slug: 'ribeirao-das-neves', nome: 'Ribeirão das Neves', km: 26,
    sobre: 'Ribeirão das Neves fica a uns 26 km da loja. O atendimento começa pelo WhatsApp: você conta como dorme, o consultor indica os modelos que fazem sentido e explica o que muda entre eles.'
  },
  {
    slug: 'belo-horizonte', nome: 'Belo Horizonte', km: 22, regiao: 'Venda Nova, Pampulha e região norte',
    sobre: 'Da região norte de BH, como Venda Nova e Pampulha, até a loja são uns 22 a 26 km pela Linha Verde. Em vez de rodar shopping atrás de colchão, você testa os modelos num showroom tranquilo, com um consultor só para você.'
  },
  {
    slug: 'sete-lagoas', nome: 'Sete Lagoas', km: 41,
    sobre: 'Sete Lagoas está a uns 41 km da loja. Para quem vem de lá, o ideal é chamar no WhatsApp antes: o consultor separa os modelos que combinam com você, e a visita rende muito mais.'
  }
];

// ---------------------------------------------------------------------
// Guias (conteúdo de pesquisa: medidas, tipos de colchão, como escolher)
// Cada seção: { h2, html }. "faq" vira FAQPage no schema.
// ---------------------------------------------------------------------
export const GUIAS = [
  {
    slug: 'medidas-de-colchao',
    titulo: 'Medidas de colchão: solteiro, viúva, casal, queen e king',
    h1: 'Medidas de colchão: guia de tamanhos',
    descricao: 'Tabela com as medidas de colchão solteiro, viúva, casal, queen e king, como medir a sua cama e quanto espaço deixar no quarto.',
    intro: 'Antes de escolher modelo e firmeza, acerte o tamanho. Aqui estão as medidas padrão que a LS trabalha e um jeito simples de conferir a sua cama.',
    secoes: [
      { h2: 'Tabela de medidas', tabelaTamanhos: true },
      { h2: 'Como medir a sua cama', html: '<p>Meça a parte interna da cama ou o tampo do box que você já tem: largura de um lado ao outro e comprimento da cabeceira até os pés. Se for trocar só o colchão, ele precisa ter a mesma medida do box. Se for trocar tudo, vale medir o quarto também.</p><p>Na dúvida, mande uma foto da cama com a fita métrica no WhatsApp que o consultor confere para você.</p>' },
      { h2: 'Quanto espaço deixar no quarto', html: '<p>Uma referência confortável é deixar uns 60 cm livres nas laterais e no pé da cama para circular, abrir guarda-roupa e arrumar a cama. Em quarto pequeno, o casal costuma caber melhor que o queen. Se a cama encosta numa parede, o queen pode caber onde parecia não caber.</p>' },
      { h2: 'Altura do colchão e da cama', html: '<p>A altura do colchão muda conforme o modelo, de uns 12 cm nos de espuma mais simples até mais de 30 cm nos de molas com pillow top. Somando a base, confira se a altura final fica boa para sentar e levantar, e se o lençol de elástico que você tem cobre a altura nova.</p>' }
    ],
    faq: [
      ['Qual a diferença entre colchão casal e queen?', 'O queen (158 × 198 cm) é 20 cm mais largo e 10 cm mais comprido que o casal (138 × 188 cm). Para quem tem mais de 1,80 m ou divide a cama com criança ou pet, o queen costuma fazer diferença.'],
      ['Qual é a medida do colchão king?', 'O king padrão no Brasil mede 193 × 203 cm. É o maior tamanho que a LS trabalha.'],
      ['Colchão viúva é o mesmo que solteirão?', 'Não. O viúva mede 128 × 188 cm, bem mais largo que o solteiro (88 × 188 cm). É uma boa opção para quarto pequeno quando o solteiro fica apertado.'],
      ['Posso colocar um colchão queen num box casal?', 'Não é indicado. O colchão precisa ter a mesma medida da base para ficar firme e não estragar as laterais.']
    ]
  },
  {
    slug: 'molas-ensacadas-ou-espuma',
    titulo: 'Colchão de molas ensacadas ou de espuma: qual escolher?',
    h1: 'Molas ensacadas ou espuma: qual colchão escolher?',
    descricao: 'Entenda a diferença entre colchão de molas ensacadas, molas interligadas e espuma, o que é densidade e qual combina com o seu jeito de dormir.',
    intro: 'Não existe um tipo melhor para todo mundo. Cada construção tem um jeito de sustentar o corpo, e a escolha certa depende de como você dorme, do seu peso e de quem divide a cama com você.',
    secoes: [
      { h2: 'Colchão de molas ensacadas', html: '<p>Cada mola fica dentro de um saquinho próprio e trabalha sozinha. O colchão acompanha melhor o formato do corpo e quase não passa movimento de um lado para o outro: quando alguém se vira, quem está ao lado continua dormindo. O miolo de molas também deixa o ar circular, então ele tende a esquentar menos.</p><p>Costuma ser a escolha de casais, principalmente com pesos diferentes, e de quem sente calor à noite.</p>' },
      { h2: 'Colchão de molas interligadas', html: '<p>Nas molas interligadas (tipo Bonnel), as molas são presas umas às outras. O colchão fica firme e resistente, mas o movimento passa mais de um lado para o outro. Costuma ter um preço mais baixo que o de molas ensacadas.</p>' },
      { h2: 'Colchão de espuma', html: '<p>O colchão de espuma tem o miolo inteiro de espuma, em uma ou mais camadas. É mais leve, silencioso e geralmente mais em conta. A <strong>densidade</strong> (D23, D28, D33, D45…) indica quanto material tem em cada metro cúbico de espuma e está ligada ao peso que o colchão aguenta. Quanto maior o peso de quem dorme, maior a densidade indicada.</p><p>Densidade não é o mesmo que firmeza: dois colchões de mesma densidade podem ter sensações diferentes. Cada colchão traz na etiqueta o peso suportado por pessoa, e o consultor confere isso com você.</p>' },
      { h2: 'E os colchões com gel, pillow top e camadas de conforto?', html: '<p>Por cima do miolo, muitos colchões têm camadas de conforto: pillow top, espumas mais macias ou espumas com gel, que ajudam a dissipar o calor. Elas mudam a sensação na hora de deitar, do mais macio ao mais firme, sem mudar o tipo de sustentação do miolo.</p>' }
    ],
    faq: [
      ['Colchão de molas ensacadas é bom para casal?', 'Costuma ser a melhor escolha para casal, porque as molas trabalham separadas e quase não passam movimento de um lado para o outro.'],
      ['O que significa D33 ou D45 no colchão de espuma?', 'É a densidade da espuma, em quilos por metro cúbico. Ela está ligada ao peso que o colchão aguenta: quanto maior a densidade, mais peso ele suporta. A etiqueta de cada colchão mostra o peso indicado por pessoa.'],
      ['Colchão de espuma esquenta mais?', 'Em geral a espuma retém um pouco mais de calor que as molas. Modelos com gel ou com miolo de molas ensacadas tendem a ser mais frescos.'],
      ['Qual dura mais, molas ou espuma?', 'Depende mais da qualidade e do uso correto do que do tipo. Densidade adequada ao peso, base certa e girar o colchão quando o modelo permite ajudam a durar mais.']
    ]
  },
  {
    slug: 'como-escolher-colchao',
    titulo: 'Como escolher colchão: guia em 5 passos',
    h1: 'Como escolher colchão em 5 passos',
    descricao: 'Tamanho, posição de dormir, firmeza, quem divide a cama e o teste na loja: um passo a passo simples para escolher o colchão certo.',
    intro: 'Comprar colchão não precisa ser complicado. Seguindo estes cinco passos, você chega na loja (ou no WhatsApp) sabendo o que perguntar.',
    secoes: [
      { h2: '1. Defina o tamanho', html: '<p>Comece pela medida da cama e do quarto. Veja a tabela completa no <a href="/guia/medidas-de-colchao/">guia de medidas de colchão</a>.</p>' },
      { h2: '2. Pense na posição em que você dorme', html: '<p><strong>De lado:</strong> costuma ir bem com um colchão médio, que deixa ombro e quadril afundarem um pouco. <strong>De barriga para cima:</strong> médio a firme, para o quadril não afundar demais. <strong>De bruços:</strong> geralmente mais firme. São referências, não regras: o teste na loja é que confirma.</p>' },
      { h2: '3. Escolha a firmeza pelo conforto, não pela fama', html: '<p>Firme não quer dizer melhor. O colchão certo segura o corpo sem formar pontos de pressão. Se você tem dor ou alguma condição na coluna, converse com seu médico ou fisioterapeuta, e conte para o consultor na hora do teste.</p>' },
      { h2: '4. Considere quem divide a cama', html: '<p>Casal com pesos ou horários diferentes sente menos o movimento do outro em colchão de molas ensacadas. Quem sente calor pode preferir molas ou espumas com gel. Entenda as diferenças no guia <a href="/guia/molas-ensacadas-ou-espuma/">molas ensacadas ou espuma</a>.</p>' },
      { h2: '5. Teste com calma antes de decidir', html: '<p>Deite de verdade, na posição em que você dorme, por alguns minutos em cada modelo. Se for casal, deitem juntos. No showroom da LS, em Lagoa Santa, os modelos ficam montados para isso, com um consultor ao lado para comparar.</p>' }
    ],
    faq: [
      ['Qual a firmeza ideal de colchão?', 'Depende do seu peso e da posição em que você dorme. Em geral, quem dorme de lado vai bem com colchão médio, e quem dorme de barriga para cima ou de bruços prefere algo mais firme. O teste na loja confirma.'],
      ['Preciso trocar a base junto com o colchão?', 'Se a base está firme, sem afundados e na mesma medida, não precisa. Base empenada ou quebrada estraga o colchão novo, então vale conferir.'],
      ['Quanto tempo devo testar um colchão na loja?', 'Alguns minutos em cada modelo, deitado na posição em que você dorme. Sentar na beirada não mostra como o colchão sustenta o corpo.'],
      ['A LS ajuda a escolher pelo WhatsApp?', 'Sim. Conte como você dorme, seu tamanho de cama e o que incomoda no colchão atual que o consultor indica os modelos e manda fotos e vídeos.']
    ]
  }
];

// ---------------------------------------------------------------------
// Páginas por tamanho ("colchão casal", "colchão solteiro"... são as buscas
// que mais acham a loja no Google). "codigo" = código do tamanho no painel.
// Os modelos listados vêm dos produtos visíveis no site que têm esse tamanho.
// ---------------------------------------------------------------------
export const TAMANHOS_SEO = [
  {
    slug: 'colchao-casal', codigo: 'C', nome: 'Casal',
    intro: 'O colchão casal (138 × 188 cm) é um dos tamanhos mais procurados na LS. Cabe na maioria dos quartos e atende bem duas pessoas de altura média. No showroom em Lagoa Santa dá para deitar nos modelos casal, comparar firmeza e altura e sair com a entrega combinada.',
    paraQuem: 'Bom para casal que divide a cama sem criança ou pet e para quarto de até uns 3 × 3 m. Se um dos dois passa de 1,80 m, vale comparar com o queen.',
    faq: [
      ['Qual a medida do colchão casal?', 'O casal padrão mede 138 × 188 cm. A altura muda conforme o modelo.'],
      ['Colchão casal ou queen: qual escolher?', 'O queen (158 × 198 cm) é 20 cm mais largo e 10 cm mais comprido. Para quem tem mais de 1,80 m ou divide a cama com criança ou pet, ele costuma fazer diferença. Se o quarto é pequeno, o casal deixa mais espaço para circular.'],
      ['Dá para trocar só o colchão e manter o box?', 'Dá, desde que o box seja da mesma medida (138 × 188 cm) e esteja firme e reto. Se o box está afundado ou rangendo, vale trocar o conjunto.']
    ]
  },
  {
    slug: 'colchao-solteiro', codigo: 'S', nome: 'Solteiro',
    intro: 'O colchão solteiro (88 × 188 cm) é o tamanho para quarto de criança, de adolescente, de hóspede ou para quem dorme sozinho num quarto menor. Na LS, em Lagoa Santa, tem solteiro de molas ensacadas e de espuma para testar no showroom.',
    paraQuem: 'Bom para uma pessoa só e para bicama ou beliche. Adolescente que está crescendo ou adulto com mais de 1,85 m pode ficar mais confortável num viúva.',
    faq: [
      ['Qual a medida do colchão solteiro?', 'O solteiro padrão mede 88 × 188 cm. A altura muda conforme o modelo.'],
      ['Qual a diferença entre solteiro e viúva?', 'O viúva (128 × 188 cm) tem o mesmo comprimento e 40 cm a mais de largura. É uma boa opção para quem dorme sozinho e quer mais espaço.'],
      ['Que colchão solteiro escolher para criança?', 'Um colchão firme ou de firmeza média, com boa ventilação e capa removível, costuma ser o mais indicado. No showroom o consultor mostra as opções pelo peso e idade da criança.']
    ]
  },
  {
    slug: 'colchao-queen', codigo: 'Q', nome: 'Queen',
    intro: 'O colchão queen (158 × 198 cm) dá mais espaço para o casal dormir sem esbarrar e é 10 cm mais comprido que o casal. Na LS, em Lagoa Santa, dá para comparar os modelos queen deitado, no showroom.',
    paraQuem: 'Bom para casal em que um dos dois passa de 1,80 m, para quem divide a cama com criança ou pet e para quarto a partir de uns 3 × 3,2 m.',
    faq: [
      ['Qual a medida do colchão queen?', 'O queen padrão mede 158 × 198 cm.'],
      ['O colchão queen cabe no meu quarto?', 'Uma referência é deixar uns 60 cm livres nas laterais e no pé da cama. Mande as medidas do quarto no WhatsApp que o consultor confere.'],
      ['Preciso trocar o box se for para o queen?', 'Sim. O queen é maior que o casal, então pede uma base box ou box baú queen.']
    ]
  },
  {
    slug: 'colchao-king', codigo: 'K', nome: 'King',
    intro: 'O colchão king (193 × 203 cm) é o maior tamanho que a LS trabalha: cada pessoa tem quase o espaço de um solteiro. No showroom em Lagoa Santa dá para testar os modelos king antes de decidir.',
    paraQuem: 'Bom para casal alto, para quem dorme com filhos ou pet e para quarto amplo. Confira se o colchão passa pela porta e pela escada na entrega.',
    faq: [
      ['Qual a medida do colchão king?', 'O king padrão no Brasil mede 193 × 203 cm.'],
      ['O king passa pela porta?', 'Na maioria das casas passa, porque o colchão vai de lado. Se a escada é estreita ou tem curva fechada, mande uma foto no WhatsApp que o consultor confere antes.'],
      ['Tem base box para colchão king?', 'Tem. A LS trabalha base box e box baú no tamanho king, para montar o conjunto na mesma compra.']
    ]
  }
];

// ---------------------------------------------------------------------
// Páginas de tema (cama box e revenda Ortobom). "filtro" escolhe quais
// produtos visíveis aparecem na lista. "intro" e "secoes" aceitam HTML.
// ---------------------------------------------------------------------
export const TEMAS = [
  {
    slug: 'cama-box', trilha: 'Cama box',
    titulo: 'Cama Box em Lagoa Santa · Conjunto Box e Box Baú Ortobom | LS Colchões',
    descricao: 'Cama box (colchão + base box) e box baú Ortobom em Lagoa Santa/MG, do solteiro ao king. Teste no showroom e parcele em até 12x sem juros. Entrega na região.',
    eyebrow: 'Revenda autorizada Ortobom', h1: 'Cama box em Lagoa Santa',
    intro: [
      'Cama box é o conjunto de colchão e base box na mesma medida. É a forma mais prática de trocar a cama inteira: a base deixa o colchão firme e nivelado, e o conjunto chega pronto para montar.',
      'No showroom da LS, em Lagoa Santa, você escolhe o colchão deitando nele e combina com a base certa: box comum ou <a href="/box-bau/">box baú</a>, que guarda edredons, travesseiros e malas embaixo da cama.'
    ],
    cartaoTitulo: 'Cama box do solteiro ao king',
    listaTitulo: 'Bases e conjuntos para montar a cama box',
    filtro: (p) => ['conjuntos-box', 'bases', 'box-bau'].includes(p.categoria_slug),
    secoes: [
      { h2: 'Box comum ou box baú?', html: '<p>A <strong>base box comum</strong> é mais leve e costuma ser mais em conta. O <strong>box baú</strong> abre com pistões e vira um armário embaixo da cama, bom para quarto pequeno ou para quem precisa de espaço para roupa de cama. Os dois deixam o colchão firme, desde que tenham a mesma medida dele.</p>' },
      { h2: 'Medidas da cama box', html: '<p>Solteiro 88 × 188 cm, viúva 128 × 188 cm, casal 138 × 188 cm, queen 158 × 198 cm e king 193 × 203 cm. A altura final soma a base e o colchão. Veja o <a href="/guia/medidas-de-colchao/">guia de medidas de colchão</a> e as páginas por tamanho: <a href="/colchao-casal/">casal</a>, <a href="/colchao-queen/">queen</a>, <a href="/colchao-king/">king</a> e <a href="/colchao-solteiro/">solteiro</a>.</p>' },
      { h2: 'Escolha o colchão primeiro', html: '<p>A base sustenta, mas quem decide o conforto é o colchão. Comece pelos <a href="/colchoes/">colchões</a> e leia <a href="/guia/molas-ensacadas-ou-espuma/">molas ensacadas ou espuma</a> se estiver em dúvida.</p>' }
    ],
    faq: [
      ['O que é cama box?', 'É o conjunto de colchão e base box na mesma medida. A base fica no lugar do estrado da cama e deixa o colchão firme e nivelado.'],
      ['Cama box ou box baú: qual escolher?', 'O box baú guarda coisas embaixo da cama e é bom para quarto pequeno. A base box comum é mais leve e geralmente mais em conta. O colchão funciona bem nos dois, desde que a medida seja a mesma.'],
      ['Posso comprar só a base e manter meu colchão?', 'Pode, se o colchão estiver em bom estado e a base for exatamente da mesma medida dele.'],
      ['Vocês entregam cama box em Vespasiano, Confins e região?', 'Sim. A LS entrega em Lagoa Santa e nas cidades vizinhas, e o consultor informa frete e prazo pelo WhatsApp antes de você fechar.'],
      ['Quais as formas de pagamento?', 'Cartão de crédito em até 12x sem juros, débito, Pix e dinheiro.']
    ],
    contatoTitulo: 'Quer montar sua cama box?',
    msg: 'Olá! Quero montar uma cama box e preciso de ajuda para escolher.'
  },
  {
    slug: 'ortobom', trilha: 'Revenda Ortobom',
    titulo: 'Colchão Ortobom em Lagoa Santa · Revenda Autorizada | LS Colchões',
    descricao: 'Revenda autorizada Ortobom em Lagoa Santa/MG: colchões, cama box e box baú com garantia de fábrica. Teste no showroom na Av. Pref. João Daher, 1277.',
    eyebrow: 'Lagoa Santa e região', h1: 'Colchão Ortobom em Lagoa Santa',
    intro: [
      'A LS Colchões é revenda autorizada Ortobom em Lagoa Santa/MG. Os colchões, as bases e os box baú chegam lacrados de fábrica, com a garantia da Ortobom.',
      'A diferença de comprar numa revenda com showroom é testar antes: os modelos ficam montados para você deitar com calma e comparar firmeza, altura e tecnologia com um consultor ao lado.'
    ],
    cartaoTitulo: 'Ortobom com showroom em Lagoa Santa',
    listaTitulo: 'Modelos Ortobom para conhecer',
    filtro: () => true,
    secoes: [
      { h2: 'Por que comprar numa revenda autorizada', html: '<p>Na revenda autorizada o produto vem da fábrica com a garantia oficial da Ortobom. Se tiver dúvida sobre a garantia de um modelo, o consultor da LS explica antes da compra.</p>' },
      { h2: 'Colchões Ortobom de molas ensacadas e de espuma', html: '<p>A LS trabalha colchões Ortobom de molas ensacadas e de espuma, do solteiro ao king. Veja a diferença entre os dois no guia <a href="/guia/molas-ensacadas-ou-espuma/">molas ensacadas ou espuma</a> e conheça os <a href="/colchoes/">colchões</a> e a <a href="/cama-box/">cama box</a>.</p>' }
    ],
    faq: [
      ['A LS Colchões é revenda autorizada Ortobom?', 'Sim. A LS Colchões é revenda autorizada Ortobom em Lagoa Santa/MG, na Av. Pref. João Daher, 1277, loja 3.'],
      ['O colchão Ortobom comprado na LS tem garantia?', 'Tem a garantia de fábrica da Ortobom. O prazo depende do modelo e vem informado no produto.'],
      ['Dá para testar o colchão Ortobom antes de comprar?', 'Dá. No showroom em Lagoa Santa os modelos ficam montados para você deitar e comparar.'],
      ['Qual o horário da loja?', 'Segunda a sexta, das 9h às 19h, e sábado, das 8h30 às 13h.']
    ],
    contatoTitulo: 'Quer conhecer os colchões Ortobom?',
    msg: 'Olá! Quero conhecer os colchões Ortobom da LS.'
  }
];
