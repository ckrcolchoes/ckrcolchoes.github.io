// ============================================================
//  EDITE AQUI: produtos, preços e promoção da CKR Colchões
// ============================================================
const LOJA = {
  whatsapp: "5585987431390",            // só números, com 55 + DDD
  telefone: "(85) 98743-1390",
  endereco: "Av. Gomes de Matos, 148 – Montese, Fortaleza – CE"
};

// Valor mínimo (em R$) para a entrega em Fortaleza. Vale para os textos do site e para o carrinho.
// Abaixo disso, o pedido vira retirada na loja.
const ENTREGA_MIN = 500;

// Desconto da promoção em %. Coloque 0 para desligar a promoção.
// Os preços abaixo são os da tabela de estoque; o desconto é aplicado sobre eles.
// Para um produto ter desconto diferente, coloque  desconto: NUMERO  nele
// (desconto: 0 = sem desconto). Sem esse campo, vale o desconto geral abaixo.
// Todos os descontos (geral, por produto e promo) acabam sozinhos quando a promoção termina (PROMO_FIM),
// a não ser que o produto tenha o seu próprio prazo (ate).
const DESCONTO = 20;

// ------------------------------------------------------------
//  TEMPO DA PROMOÇÃO (só você edita aqui; o cliente não vê este arquivo na tela)
//  Formato: "AAAA-MM-DDTHH:MM:00-03:00"  (-03:00 = horário de Fortaleza)
// ------------------------------------------------------------
const PROMO_FIM = "";   // quando a promoção acaba. "" = sem prazo
const PROMO_RELOGIO = true;                       // true mostra o relógio no topo; false esconde
const PROMO_TITULO = "OFERTA DE NATAL termina em";
const PROMO_ENCERRA = true;                       // true = ao acabar o tempo, os descontos desligam sozinhos

// Para dar prazo a UM produto, coloque nele:  ate: "2026-12-05T18:00:00-03:00"
// Depois dessa data ele volta ao preço normal sozinho.

// A cada quantos segundos o banner troca para os próximos 3 produtos.
const BANNER_SEGUNDOS = 3;

// ------------------------------------------------------------
//  OFERTA EM DESTAQUE (popup ao abrir o site + mini no canto)
//  produto: nome EXATO do produto na lista abaixo
//  mini*: tempos em segundos
// ------------------------------------------------------------
const OFERTA = {
  ativa: true,                 // false desliga o popup e o mini
  produto: "Soft D-20",
  tamanho: 0,                  // 0 = primeiro tamanho da lista
  titulo: "Oferta de NATAL",
  condicao: "Válido até 24/12",                // texto extra opcional (ex.: "Válido até domingo")
  ate: "2026-12-24T18:00:00-03:00",                     // fim da oferta em destaque. Ex.: "2026-11-27T23:59:00-03:00". "" = sem prazo
  rodape: "Enquanto durar o estoque · Entrega grátis em Fortaleza acima de R$ 500",
  umaVezPorSessao: true,       // false = o popup grande abre em toda visita/recarga
  miniInicio: 8,               // depois de fechar o popup, o mini aparece após X s
  miniDuracao: 12,             // o mini fica X s na tela
  miniIntervalo: 30,           // pausa de X s até o mini voltar
  miniVezes: 4                 // quantas vezes o mini aparece; depois some de vez
};

// ------------------------------------------------------------
//  TEMA DECORATIVO DA ÉPOCA (Natal, Páscoa...)  - enfeita o banner do topo do site
//  Liga sozinho em "de" e desliga sozinho em "ate". Para desligar já: apague o bloco ou coloque ate no passado.
//  fundo: foto de fundo do banner | imagem: foto/gif animado ao lado do texto
//  tag: troca o selo amarelo do banner ("" = mantém) | luzesTopo: fio de luzes piscando | neve: neve caindo
//  Para testar fora da data: abra o site com ?tema=natal no final do endereço.
//  (as imagens do tema ficam na pasta "img" do GitHub, junto com as outras)
// ------------------------------------------------------------
const TEMAS = [
  { nome: "natal",
    de:  "2026-11-29T00:00:00-03:00",
    ate: "2026-12-26T23:59:00-03:00",
    fundo:  "img/natal-fundo.webp",
    imagem: "img/natal-casal.webp",
    alt: "Papai Noel e Mamãe Noel no colchão CKR",
    tag: "NATAL CKR",
    luzesTopo: true,
    neve: true }
];

// cat: "colchao" | "base" | "cabeceira" | "travesseiro" | "acessorio"
// img: nome do arquivo (sem .webp) dentro da pasta "img" do GitHub
// tamanhos: [rótulo, preço da tabela, referência, estoque]
//   preço = null  -> aparece "Consulte o preço" (coloque o número depois)
//   estoque = null -> não mostra quantidade
// promo: preço promocional fixo (só em produto com 1 tamanho); o % do selo é calculado sozinho.
//        Vale só enquanto a promoção estiver no ar. Apague o campo para usar o desconto normal.
// dif: lista de diferenciais mostrados na tela do produto
// ate: (opcional) data/hora em que o desconto DESTE produto acaba
const venda = (compra, margem) => Math.round(compra * (100 + margem)) / 100;
const PRODUTOS = [
  { nome: "Soft D-20", cat: "colchao", img: "soft-d20", promo: 249.99,
    desc: "Colchão de espuma D20, leve e econômico para o dia a dia.",
    dif: ["Espuma D20", "Opção econômica"],
    tamanhos: [["Solteiro 88×188", 399.00, "REF-SOFT-D20", 0]] },
  { nome: "Freedom", cat: "colchao", img: "freedom",
  desc: "Molas superpocket ensacadas, pillow top em espuma viscoelástica e sistema No Turn: a combinação de qualidade, beleza e conforto.",
  dif: ["Molas superpocket ensacadas individualmente", "Pillow top em espuma viscoelástica", "Camada de sustentação em espuma D33", "Sistema No Turn: não precisa virar", "Tecido de malha super soft"],
  tamanhos: [
    ["Solteiro 88×188", null, "FREEDOM-88", null],
    ["Casal 138×188", 2418.14, "1041691790", 1],
    ["Queen 158×198", null, "FREEDOM-158", null]
  ] },
  { nome: "Versalhes", cat: "colchao", img: "versalhes", desconto: 40,
    desc: "Espuma viscoelástica: se molda ao corpo e alivia pontos de pressão. Partículas de gel: ajudam a dissipar o calor e dão sensação de frescor. Pillow top.",
    dif: ["tecido com partículas de gel e fio de toque frio", "Tecnologia de microporos"],
    tamanhos: [["Casal 158×198", venda(1255, 233.30), "CON-500", 1], ["Casal 138×188", venda(1174, 233.30), "2026100117090502", 1]] },
  { nome: "Elegante Super Pocket", cat: "colchao", img: "ELEGANT",
    desc: "Molas superpocket ensacadas individualmente. Conforto extra com ótimo custo-benefício.",
    dif: ["Molas superpocket ensacadas", "Revestimento em malha"],
    tamanhos: [["Casal 138×188", 1873.58, "1041527882", 2]] },
  { nome: "Deep Sleep", cat: "colchao", img: "Deep-Sleep", desconto: 0,
    desc: "Molas superpocket ensacadas e lâmina de EPS. Conforto extra com ótimo custo-benefício.",
    dif: ["Molas superpocket ensacadas", "Lâmina de EPS", "Revestimento em malha"],
    tamanhos: [["Casal 138×188", null, "2026082016444398", null]] },
  { nome: "Airtech 1.0.0", cat: "colchao", img: "airtech-100",
    desc: "Revestimento em malha com tecnologia de microporos e camada de espuma D33. Conforto e boa respirabilidade.",
    dif: ["Revestimento em malha", "Bordado em matelassê", "Tecnologia de microporos", "Lâmina de EPS"],
    tamanhos: [["Solteiro 88×188", 755.58, "CON-005", 1], ["Casal 138×188", 1083.03, "2026100117090102", 5]] },
  { nome: "Airtech 1.5.0 Ortopillow", cat: "colchao", img: "airtech-150", desconto: 40,
    desc: "Malha com microporos e camada extra de conforto Ortopillow. Mais maciez e durabilidade.",
    dif: ["Camada Ortopillow", "Revestimento em malha", "Bordado em matelassê", "Tecnologia de microporos"],
    tamanhos: [["Solteiro 88×188x18", venda(632.51, 233.30), "2026082516021804", 0], ["Casal 138×188", venda(700.20, 135.20), "2026100811175102", 2]] },
  { nome: "Airtech Spring Pocket", cat: "colchao", img: "airtech-spring",
    desc: "Molas ensacadas individualmente: sustentação para o corpo e menos transferência de movimento.",
    dif: ["Molas ensacadas individualmente", "Menos transferência de movimento", "Revestimento em malha"],
    tamanhos: [
    ["Solteiro 88×188x25", 1156.74, "2026082516021805", 0],
    ["Solteirão 108×198x25", 1458.12, "2026101214262931", 1],
    ["Casal 138×188x25", 1615.61, "2026082516021806", 0],
    ["Casal 138×188x30", 1729.80, "1040420616", 0],
    ["Casal 158×198", null, "2026151512253625", null]] },
  { nome: "Fit Spring", cat: "colchao", img: "fit-spring",
    desc: "Sistema de molas com bordado em matelassê e microporos para a passagem de ar.",
    dif: ["Sistema de molas", "Bordado em matelassê", "Tecnologia de microporos", "Tecido de malha"],
    tamanhos: [["Solteiro 88×188", 1233.13, "2026080110163402", 0], ["Casal 138×188x26", 1755.25, "2026082016413700", 2]] },
  { nome: "FIT SPRING POCKET", cat: "colchao", img: "FIT SPRING POCKET", desconto: 0,
    desc: "Molas superpocket ensacadas. Conforto extra com ótimo custo-benefício.",
    dif: ["Molas superpocket ensacadas", "Revestimento em malha"],
    tamanhos: [["Casal 138×188X30", 2120.33, "1041528678", 0]] },
  { nome: "Iso Superpocket", cat: "colchao", img: "iso-superpocket", desconto: 0,
    desc: "Molas superpocket ensacadas e lâmina de EPS. Conforto extra com ótimo custo-benefício.",
    dif: ["Molas superpocket ensacadas", "Lâmina de EPS", "Revestimento em malha"],
    tamanhos: [["Casal 138×188", null, "2026082016444300", null]] },
  { nome: "Physical Nanolastic Ortopillow", cat: "colchao", img: "physical-nano",
    desc: "Espuma Nanolastic com Ortopillow, que funciona como um travesseiro sobre o colchão. Alivia pontos de pressão.",
    dif: ["Camada Ortopillow", "Espuma certificada 100% poliuretano", "Sistema No Turn"],
    tamanhos: [
    ["Solteiro 88×188x23", venda(458.51, 135.20), "2026082016444301", 3], 
    ["Solteirão 108×198x23", venda(539.78, 135.20), "2026100117195903", 1],
    ["Casal 138×188x23", venda(651.53, 135.20), "2026100117195900", 1]] },
  { nome: "Physical Ultra Resistente", cat: "colchao", img: "physical-ultra",
    desc: "Tecido em poliéster e fibra de alta resistência com espuma firme. Tratamento contra ácaros e fungos.",
    dif: ["Tecido em poliéster com matelassê", "Espuma firme certificada", "Tratamento antiácaro"],
    tamanhos: [
    ["Solteiro 78×188", null, "2026082516021855", null],
    ["Solteiro 88×188x17", 799.30, "2026082516021800", 0],
    ["Solteiro 88×188x20", 916.90, "2026080110090802", 0],
    ["Casal 138×188x17", venda(530.37, 135.20), "2026053008483404", 4]] },
  { nome: "Physical Resistente Liso", cat: "colchao", img: "physical-liso", desconto: 15,
    desc: "Tecido em poliéster e espuma firme certificada. Ótimo para o dia a dia.",
    dif: ["Tecido em poliéster", "Espuma certificada 100% poliuretano", "Tratamento antiácaro"],
    tamanhos: [["Solteiro 88×188x12", null, "CON-006", null], ["Casal 138×188x12", 898.86, "2026050209463100", 1]] },
  { nome: "Star Black", cat: "colchao", img: "star-black", desconto: 40,
    desc: "Base de molas ensacadas com placa EPS, que dá mais estabilidade ao deitar. Camada de conforto em espuma D26.",
    dif: ["Estrutura de molas ensacadas", "Lâmina de espuma viscoelástica", "Bordado em espuma convencional", "Lâmina EPS"],
    tamanhos: [["Casal 138×188×38", venda(898.43, 233.30), "STAR-BLACK-138", 1]] },
  { nome: "Fit 33", cat: "colchao", img: "fit-33", desconto: 0,
    desc: "Espuma D33 com revestimento em malha e bordado em matelassê. Desempenho e durabilidade.",
    dif: ["Espuma D33", "Revestimento em malha de poliéster", "Bordado em matelassê"],
    tamanhos: [["Solteiro 88×188", 838.63, "CON-007", 0]] },
  { nome: "Light D28", cat: "colchao", img: "fit-28", desconto: 0,
    desc: "Colchão de espuma Light D28, opção leve e econômica para o dia a dia. Foto ilustrativa (linha Fit 28).",
    dif: ["Espuma D28", "Opção econômica"],
    tamanhos: [["Solteiro 88×188×14", venda(329.06, 135.20), "2026082516021801", 3]] },
  { nome: "Light D33", cat: "colchao", img: "light-33",
    desc: "Colchão de espuma Light D33, com mais densidade e durabilidade que o D28. Foto ilustrativa (linha Fit 33).",
    dif: ["Espuma D33", "Ótimo custo-benefício"],
    tamanhos: [["Solteiro 88×188×17", null, "2026082516021810", null], ["Casal 138×188×17", 1341.86, "2026082516021809", 0]] },
  { nome: "Base Sommier Baú", cat: "base", img: "base-bau",
    desc: "Baú com estrutura em madeira de reflorestamento tratada. Muito espaço para guardar roupa de cama e o que mais precisar.",
    dif: ["Madeira de reflorestamento tratada", "Sistema de amortecedores pneumáticos", "Muito espaço de armazenamento"],
    tamanhos: [
    ["Casal 138×188×39", venda(641.61, 135.20), "BAU-138", 1], 
    ["Solteiro 88×188×25 (preta)", venda(514.39, 135.20), "2026100117155902", 0]] },
  { nome: "Base Baú Bege", cat: "base", img: "cama_bau_bege",
    desc: "Baú com estrutura em madeira de reflorestamento tratada. Muito espaço para guardar roupa de cama e o que mais precisar.",
    dif: ["Madeira de reflorestamento tratada", "Sistema de amortecedores pneumáticos", "Muito espaço de armazenamento"],
    tamanhos: [
    ["Casal 138×188×39", venda(641.61, 135.20), "BAU-138x39", 1]] },
  { nome: "Base Sommier Corino Vazada", cat: "base", img: "cama_bau_Vaz", desconto: 40,
    desc: "Forração em tecido sintético com acabamento sofisticado. Dá firmeza na sustentação sem perder o conforto. Foto da versão preta vazada.",
    dif: ["Forração em corino", "Estrutura de madeira de reflorestamento", "Pés rosqueáveis"],
    tamanhos: [["Solteiro 88×188×31 (preta courino vazada)", venda(612.34, 233.30), "2026100117195901", 1], ["Solteirão 108×198×23 (cinza)", 577.30, "2026100117195904", 0]] },
  { nome: "Colchão Auxiliar Cori Nero", cat: "colchao", img: "auxiliar-cori",
    desc: "Ótimo para aproveitar o espaço do quarto quando usado com uma base vazada. Tecido macio e espuma firme.",
    dif: ["Tecido em poliéster macio", "Espuma firme certificada 100% poliuretano", "Bordado em matelassê"],
    tamanhos: [["Auxiliar 79×171×11", 592.16, "2026100117195902", 1]] },
  { nome: "Base Vazada", cat: "base", img: "base_vazada",
    desc: "Base com estrutura em madeira de reflorestamento tratada.",
    dif: ["Madeira de reflorestamento tratada"],
    tamanhos: [
    ["SOLTEIRO 88×188×25", venda(514.39, 135.20), "BASE-88x25", 1]] },
  { nome: "Conjungada Vazada", cat: "base", img: "conjugada_vaz1",
    desc: "Base com colchão conjugada, com estrutura de madeira tratada. Foto ilustrativa.",
    dif: ["Estrutura de madeira tratada", "Camada de espuma na superfície", "Pés rosqueáveis"],
    tamanhos: [["Solteiro 88×188×37", venda(353.20, 135.20), "CKR-CONJVAZ1-88", 1]] },
  { nome: "Base Baú Solteiro", cat: "base", img: "base_bau_solteiro.webp",
    desc: "Base baú com espaço para guardar roupa de cama e outros itens.",
    dif: ["Espaço de armazenamento"],
    tamanhos: [["Solteiro 88×188x25", venda(514.39, 135.20), "CKR-BAUVAZ-88", 1]] },
  { nome: "Conjugado Solteiro", cat: "base", img: "Conjugada com Auxiliar.webp",
    desc: "Base conjugada vazada para auxiliar.",
    dif: ["Espaço para auxiliar"],
    tamanhos: [["Solteiro 88×188x37", venda(514.39, 135.20), "CKR-conjug-88", 1]] },
  { nome: "Box Standard", cat: "base", img: "base-sommier-1",
    desc: "Base para o seu colchão, com estrutura de madeira tratada. Foto ilustrativa.",
    dif: ["Estrutura de madeira tratada", "Camada de espuma na superfície", "Pés rosqueáveis"],
    tamanhos: [["Casal 158×198×30 (preto)", 938.45, "2026082516021699", 1], ["Solteiro 88×188×30", null, "2026082516021599", 0],
    ["Casal 138×188×23", null, "202608251602199", 0]] },
  { nome: "Box Sommier", cat: "base", img: "base-sommier",
    desc: "Base sommier para o seu colchão, com estrutura de madeira tratada. Foto ilustrativa.",
    dif: ["Estrutura de madeira tratada", "Camada de espuma na superfície", "Pés rosqueáveis"],
    tamanhos: [["Solteiro 88×188×23", 382.04, "2026082516021807", 10], ["Solteirão Corino Cinza 108×198×23", 577.30, "1051612143", 2],
    ["Casal 138×188×23", 528.28, "2026082516021808", 11], ["Casal 138×188×30", 590.05, "1050315944", 1], ["Casal 158×198×30", 868.10, "CON-011", 1]] },
  { nome: "Cabeceira Piave Veludo Bege", cat: "cabeceira", img: "cabeceira-piave-bege", desconto: 30,
    desc: "Revestida em veludo 100% poliéster, dá um toque moderno e agradável ao ambiente. Foto ilustrativa com a cor adaptada ao bege.",
    dif: ["Veludo 100% poliéster", "Placa de espuma certificada", "Estrutura de madeira de reflorestamento"],
    tamanhos: [["160×120×8", 584.10, "20251203125958", 1]] },
  { nome: "Travesseiro Viscoelástico", cat: "travesseiro", img: "trav-visco", desconto: 0,
    desc: "Espuma viscoelástica que se molda ao pescoço e à cabeça. Apoio e conforto a noite toda.",
    dif: ["Espuma viscoelástica", "Antiácaro"],
    tamanhos: [["40×60 cm", null, "20260615142619", null]] },
  { nome: "Travesseiro Nuvem", cat: "travesseiro", img: "trav-nuvem", desconto: 10,
    desc: "Espuma Hiper Soft muito macia e flexível, com revestimento que retém menos calor e reduz a transpiração.",
    dif: ["Espuma Hiper Soft", "Revestimento em tecido não tecido", "Antiácaro"],
    tamanhos: [["60×40 cm", 98.69, "2026100117155903", 4]] },
  { nome: "Travesseiro Flocos", cat: "travesseiro", img: "trav-flocos", desconto: 10,
    desc: "Produzido com flocos de espuma, que dão maciez e distribuem melhor a pressão sob a cabeça.",
    dif: ["Flocos de espuma", "Revestimento em tecido não tecido", "Antiácaro"],
    tamanhos: [["60×40 cm", 23.52, "1090710090", 23]] },
  { nome: "Suavencosto Sleep", cat: "acessorio", img: "suavencosto", desconto: 15,
    desc: "Peça de espuma para se recostar com conforto. Ideal para leitura, TV e momentos de relaxamento.",
    dif: ["Capa em tecido 100% poliéster", "Espuma 100% poliuretano"],
    tamanhos: [["40×40×55 cm", 131.03, "2026082516142107", 5]] },
  { nome: "Protetor de Colchão", cat: "acessorio", img: "protetor", desconto: 10,
    desc: "Protetor impermeável: protege o colchão contra líquidos, suor e impurezas e aumenta a durabilidade.",
    dif: ["Impermeável", "Revestimento lateral em tecido de poliéster", "Antiácaro"],
    tamanhos: [
    ["Solteiro 90×190", 101.77, "CON-002", 2], 
    ["Casal 140×190", 128.70, "CON-009", 3], 
    ["Queen 160×200", 138.63, "CON-003", 3], 
    ["Comercial 30 cm (200×110)", 119.79, "CON-001", 0]] },
  { nome: "Almofada Roll", cat: "acessorio", img: "almofada-roll", desconto: 10,
    desc: "Almofada com enchimento em espuma flocada, revestida em tecido nobuck. Cor: camurça cinza.",
    dif: ["Espuma flocada", "Tecido nobuck"],
    tamanhos: [["135×20×20 cm", 96.69, "2026100117090100", 1]] },
  { nome: "Mochila Camping", cat: "acessorio", img: "mochila", desconto: 10,
    desc: "Prática e leve: serve para transportar e guardar o colchonete depois do uso.",
    dif: ["Tecido em poliéster", "Placa de espuma certificada 100% poliuretano"],
    tamanhos: [["40×175×55 cm", 129.12, "2026021108082601", 1]] },
  { nome: "Colchonete Casca de OVO", cat: "acessorio", img: "ovo_principal", desconto: 0,
    desc: "Sem Revestimento, ideal para exercícios físicos e Acamados. Espuma certificada 100% poliuretano.",
    dif: ["Espuma certificada 100% poliuretano"],
    tamanhos: [["80×90×0,4 cm", 159.00, "2026021108082699", 1]] },
  { nome: "Colchonete para Academia", cat: "acessorio", img: "colchonete-academia", desconto: 15,
    desc: "Revestimento em napa 100% poliéster que não retém líquidos, ideal para exercícios físicos. Espuma certificada 100% poliuretano, com logo.",
    dif: ["Napa 100% poliéster", "Não retém líquidos", "Espuma certificada 100% poliuretano"],
    tamanhos: [["40×90×40 cm", 89.26, "2026021108082600", 1]] },
  { nome: "Encosto casca de OVO Relax Premium Zeflex", cat: "acessorio", img: "encosto-relax", desconto: 10,
    desc: "Encosto de espuma para relaxar e se recostar com conforto na cama ou no sofá.",
    dif: ["Espuma Zeflex", "Apoio para relaxar"],
    tamanhos: [["40×40×60 cm", 157.58, "2026081409010000", 0]] },
  { nome: "Travesseiro Conforto Anatômico", cat: "travesseiro", img: "conforto-anatomico", desconto: 10,
    desc: "Alivia o estresse e as tensões, funcionando como suporte para a cervical durante o sono. Formato anatômico.",
    dif: ["Formato anatômico", "Espuma viscoelástica 100% poliuretano", "Revestimento 100% algodão"],
    tamanhos: [["40×60 cm", 156.36, "CON-008", 4]] }
];
