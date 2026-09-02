/* ===================================================================
   AGENDA DE MENTIRA — só para a prévia no GitHub Pages.
   -------------------------------------------------------------------
   O GitHub Pages serve arquivo parado: não tem Node, não tem banco,
   não tem nada. Este arquivo finge ser o servidor para o cliente
   conseguir clicar na prévia e entender o que comprou.

   O que ele copia do servidor de verdade: o expediente da barbearia,
   a grade de 15 em 15 minutos, a duração de cada serviço e a
   antecedência mínima. Ou seja: os horários que aparecem na prévia são
   os mesmos que apareceriam no ar.

   O que ele NÃO faz — e por isso a prévia não substitui a instalação:
   as reservas ficam guardadas só no navegador de quem está olhando
   (some ao limpar o histórico), ninguém mais enxerga, e o barbeiro não
   recebe nada. Na Hostinger, este arquivo simplesmente não é carregado.
   =================================================================== */
(function () {
  "use strict";

  const CFG = {
    slug: "tom-jones",
    nome: "Tom Jones Barber Studio",
    cidade: "Campo Grande/MS",
    endereco: "R. Dr. Mario Quintanilha, 57B — Vila Bandeirante",
    mapa: "https://maps.app.goo.gl/ECkU4MRYPJuJSM9DA",
    site: "../",
    whatsapp: "5567992659409",
    fuso: "America/Campo_Grande",
    passo: 15,
    anteced: { minHoras: 2, maxDias: 30 },
    expediente: {
      "0": [], "1": [],
      "2": [["09:00", "19:00"]], "3": [["09:00", "19:00"]],
      "4": [["09:00", "19:00"]], "5": [["09:00", "19:00"]],
      "6": [["08:00", "18:00"]]
    },
    servicos: [
      { id: "corte", nome: "Corte personalizado", minutos: 45, preco: 50, descricao: "Conversa, lavagem, máquina e tesoura, acabamento na navalha." },
      { id: "barba", nome: "Barba na navalha", minutos: 30, preco: 40, descricao: "Toalha quente, óleo, desenho no fio e bálsamo." },
      { id: "combo", nome: "Corte + barba", minutos: 75, preco: 85, descricao: "Os dois na mesma cadeira, na ordem certa." },
      { id: "infantil", nome: "Corte infantil", minutos: 40, preco: 45, descricao: "Até 10 anos, sem pressa." },
      { id: "pezinho", nome: "Pezinho", minutos: 15, preco: 25, descricao: "Acabamento da nuca, costeleta e testa." },
      { id: "sobrancelha", nome: "Sobrancelha", minutos: 15, preco: 20, descricao: "Limpeza na navalha, respeitando o desenho." }
    ]
  };

  /* ---------------------------- as mesmas contas ---------------------------- */

  const paraMin = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
  const paraHora = (m) =>
    String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");

  function agoraNo(fuso) {
    const p = {};
    for (const parte of new Intl.DateTimeFormat("en-CA", {
      timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date())) p[parte.type] = parte.value;
    return { data: p.year + "-" + p.month + "-" + p.day, minutos: +p.hour * 60 + +p.minute };
  }

  const diaDaSemana = (d) => {
    const [a, m, x] = d.split("-").map(Number);
    return new Date(Date.UTC(a, m - 1, x)).getUTCDay();
  };
  const somaDias = (d, n) => {
    const [a, m, x] = d.split("-").map(Number);
    return new Date(Date.UTC(a, m - 1, x + n)).toISOString().slice(0, 10);
  };

  const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho",
    "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const porExtenso = (d) => {
    const [, m, x] = d.split("-").map(Number);
    return DIAS[diaDaSemana(d)] + ", " + x + " de " + MESES[m - 1];
  };

  /* -------------------------- a agenda de brinquedo --------------------------
     Duas fontes de ocupação: um punhado de horários "já vendidos",
     sorteados de um jeito que sempre dá o mesmo resultado (senão a
     agenda muda a cada F5 e o cliente acha que está com defeito), mais
     o que a própria pessoa reservar durante a visita. */

  const CHAVE = "velo-demo-tom-jones";

  const minhasReservas = () => {
    try { return JSON.parse(localStorage.getItem(CHAVE) || "[]"); }
    catch (_) { return []; }
  };
  const guarda = (lista) => {
    try { localStorage.setItem(CHAVE, JSON.stringify(lista)); } catch (_) {}
  };

  /* O painel do barbeiro tem duas coisas próprias: os bloqueios que ele
     cria e o estado que ele carimba em cada reserva ("veio", "faltou").
     Nenhuma das duas existe na agenda de brinquedo do cliente, então
     moram em gavetas separadas do mesmo navegador. */
  const CHAVE_BLOQ = CHAVE + "-bloqueios";
  const CHAVE_ESTADO = CHAVE + "-estados";

  const leGaveta = (chave, vazio) => {
    try { return JSON.parse(localStorage.getItem(chave) || vazio); }
    catch (_) { return JSON.parse(vazio); }
  };
  const guardaGaveta = (chave, valor) => {
    try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (_) {}
  };

  const CHAVE_SESSAO = CHAVE + "-painel";

  const bloqueios = () => leGaveta(CHAVE_BLOQ, "[]");
  const estados = () => leGaveta(CHAVE_ESTADO, "{}");
  const entrou = () => leGaveta(CHAVE_SESSAO, "false") === true;

  // sorteio preso à data: mesma data, mesma agenda, sempre
  function embaralhado(semente) {
    let x = 0;
    for (const letra of semente) x = (x * 31 + letra.charCodeAt(0)) % 100000;
    return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
  }

  /* Os horários "já vendidos" do dia. Ficam numa função à parte porque o
     painel do barbeiro precisa dos mesmos blocos para dar nome a eles: se
     cada tela sorteasse o seu, o cliente veria um dia cheio e o barbeiro
     veria outro. */
  function presosSorteados(data) {
    const presos = [];
    const faixas = CFG.expediente[String(diaDaSemana(data))] || [];
    if (!faixas.length) return presos;

    /* Nada de agenda vendida além da janela em que o cliente consegue
       marcar. Sem este corte, o painel da prévia mostrava novembro lotado
       de um mês que a tela do cliente nem deixa abrir — e a primeira
       pergunta de quem está vendo a demonstração virava essa. */
    if (data > somaDias(agoraNo(CFG.fuso).data, CFG.anteced.maxDias)) return presos;

    const sorteia = embaralhado(data);
    for (const [abre, fecha] of faixas) {
      const de = paraMin(abre), ate = paraMin(fecha);
      // por volta de 40% da agenda vendida: cheia o bastante para
      // parecer uma barbearia boa, vazia o bastante para o combo de
      // 1h15 ainda achar buraco — que é o serviço mais difícil de encaixar
      for (let t = de; t < ate; t += 45) {
        if (sorteia() < 0.4) presos.push({ de: t, ate: t + 45 });
      }
    }
    return presos;
  }

  function ocupadosDoDia(data) {
    const presos = presosSorteados(data).slice();
    for (const r of minhasReservas()) {
      if (r.data === data) presos.push({ de: paraMin(r.inicio), ate: paraMin(r.fim) });
    }
    // o que o barbeiro fechou no painel some da tela do cliente: é o
    // vaivém que faz a prévia valer como demonstração
    for (const b of bloqueios()) {
      if (b.data === data) presos.push({ de: paraMin(b.inicio), ate: paraMin(b.fim) });
    }
    return presos;
  }

  /* -------------------- a agenda vista pelo barbeiro --------------------
     Os mesmos blocos que ocupam a tela do cliente, agora com nome e
     serviço. Os nomes saem de um segundo sorteio, preso à data mas com
     semente própria: mexer nele não pode mudar QUAIS horários estão
     vendidos, só quem os comprou. */

  const NOMES = [
    "Rafael Prado", "Diego Nantes", "Lucas Arruda", "Bruno Vilela",
    "Thiago Rocha", "Marcelo Assis", "Vinícius Paiva", "Gustavo Leite",
    "André Bezerra", "Felipe Corrêa", "Caio Menezes", "Rodrigo Vasques",
    "Otávio Nunes", "Henrique Salles", "Murilo Campos", "Pedro Ivo"
  ];

  function agendaDoDia(data, carimbos) {
    const sorteia = embaralhado(data + ":quem");

    /* Só serviços que cabem no bloco. Os blocos vendidos têm 45 minutos;
       sorteando o combo de 1h15 entre eles, a reserva das 14:15 terminava
       às 15:30 por cima da das 15:00 — e o barbeiro abria a demonstração
       e via a agenda dele com dois clientes na mesma cadeira. */
    const cabem = CFG.servicos.filter((s) => s.minutos <= 45);

    const lista = presosSorteados(data).map((p) => {
      const nome = NOMES[Math.floor(sorteia() * NOMES.length)];
      const servico = cabem[Math.floor(sorteia() * cabem.length)];
      // o código precisa ser o mesmo em toda visita: é ele que amarra o
      // carimbo de "veio" ou "faltou" à reserva certa
      const codigo = "D" + data.slice(5).replace("-", "") + paraHora(p.de).replace(":", "");
      const fone = "679" + String(90000000 + Math.floor(sorteia() * 9999999)).slice(0, 8);
      return {
        codigo,
        data,
        inicio: paraHora(p.de),
        fim: paraHora(p.de + servico.minutos),
        servico: servico.id,
        servicoNome: servico.nome,
        preco: servico.preco,
        nome,
        telefone: fone,
        obs: "",
        estado: carimbos[codigo] || "marcada"
      };
    });

    // e o que a própria pessoa marcou passeando pela prévia
    for (const r of minhasReservas()) {
      if (r.data !== data) continue;
      lista.push({
        codigo: r.codigo, data: r.data, inicio: r.inicio, fim: r.fim,
        servico: "", servicoNome: r.servico, preco: r.preco,
        nome: r.nome || "Você, na prévia", telefone: r.telefone, obs: "",
        estado: carimbos[r.codigo] || "marcada"
      });
    }
    return lista;
  }

  function livres(servico, data) {
    const agora = agoraNo(CFG.fuso);
    if (data < agora.data || data > somaDias(agora.data, CFG.anteced.maxDias)) return [];

    const presos = ocupadosDoDia(data);
    const cedoDemais = agora.minutos + CFG.anteced.minHoras * 60;
    const saida = [];

    for (const [abre, fecha] of CFG.expediente[String(diaDaSemana(data))] || []) {
      const de = paraMin(abre), ate = paraMin(fecha);
      for (let inicio = de; inicio + servico.minutos <= ate; inicio += CFG.passo) {
        if (data === agora.data && inicio < cedoDemais) continue;
        const fim = inicio + servico.minutos;
        if (presos.some((p) => inicio < p.ate && p.de < fim)) continue;
        saida.push(paraHora(inicio));
      }
    }
    return saida;
  }

  /* ------------------------- respondendo no lugar da API ------------------------- */

  const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const codigoNovo = () =>
    Array.from({ length: 6 }, () => ALFABETO[Math.floor(Math.random() * ALFABETO.length)]).join("");

  const espera = (ms) => new Promise((pronto) => setTimeout(pronto, ms));

  window.AGENDA_DE_MENTIRA = async function (caminho, opcoes) {
    // uma paradinha de propósito: sem ela a tela responde rápido demais
    // e não dá para perceber que houve uma consulta
    await espera(230);

    const [rota, consulta] = caminho.replace(/^\//, "").split("?");
    const busca = new URLSearchParams(consulta || "");
    const corpo = opcoes && opcoes.body ? JSON.parse(opcoes.body) : {};
    const servico = CFG.servicos.find((s) => s.id === (busca.get("servico") || corpo.servico));

    if (rota === "config") return CFG;

    if (rota === "dias") {
      const hoje = agoraNo(CFG.fuso).data;
      const quantos = Number(busca.get("dias")) || 21;
      const dias = [];
      for (let i = 0; i < quantos; i++) {
        const data = somaDias(hoje, i);
        const fechado = !(CFG.expediente[String(diaDaSemana(data))] || []).length;
        dias.push({ data, fechado, vagas: fechado ? 0 : livres(servico, data).length });
      }
      return { hoje, dias };
    }

    if (rota === "horarios") {
      return { data: busca.get("data"), servico: servico.id, horarios: livres(servico, busca.get("data")) };
    }

    if (rota === "reservar") {
      if (!String(corpo.nome || "").trim()) throw new Error("Escreva seu nome.");
      if (String(corpo.telefone || "").replace(/\D/g, "").length < 10) {
        throw new Error("Escreva um telefone com DDD.");
      }
      if (!livres(servico, corpo.data).includes(corpo.inicio)) {
        throw new Error("Alguém marcou esse horário agora há pouco. Escolha outro, por favor.");
      }

      const fim = paraHora(paraMin(corpo.inicio) + servico.minutos);
      const reserva = {
        codigo: codigoNovo(), data: corpo.data, inicio: corpo.inicio, fim,
        servico: servico.nome, preco: servico.preco,
        telefone: String(corpo.telefone).replace(/\D/g, ""),
        porExtenso: porExtenso(corpo.data)
      };
      guarda(minhasReservas().concat(reserva));
      return reserva;
    }

    if (rota === "cancelar") {
      const codigo = String(corpo.codigo || "").trim().toUpperCase();
      const fone = String(corpo.telefone || "").replace(/\D/g, "").replace(/^55/, "");
      const lista = minhasReservas();
      const achou = lista.find((r) => r.codigo === codigo && r.telefone === fone);
      if (!achou) throw new Error("Não achei uma reserva ativa com esse código e telefone.");
      guarda(lista.filter((r) => r !== achou));
      return { ok: true };
    }

    /* ===================== o painel do barbeiro =====================
       Mesmas rotas do servidor de verdade, respondidas aqui. A senha é
       "demo" e está escrita na tela: esta cópia serve para o barbeiro
       ver o painel antes de comprar, não para guardar segredo. */

    if (rota === "sessao") {
      return { autenticado: entrou(), barbearia: CFG.nome };
    }

    if (rota === "entrar") {
      if (String(corpo.senha || "").trim().toLowerCase() !== "demo") {
        throw new Error("Senha incorreta. Nesta demonstração é: demo");
      }
      guardaGaveta(CHAVE_SESSAO, true);
      return { ok: true };
    }

    if (rota === "sair") {
      guardaGaveta(CHAVE_SESSAO, false);
      return { ok: true };
    }

    if (["agenda", "bloquear", "liberar", "estado"].includes(rota) && !entrou()) {
      const e = new Error("Entre com a senha do painel.");
      e.status = 401;
      throw e;
    }

    if (rota === "agenda") {
      const agora = agoraNo(CFG.fuso);
      const de = busca.get("de") || agora.data;
      const quantos = Math.min(Number(busca.get("dias")) || 7, 60);
      const carimbos = estados();
      const dias = [];

      for (let i = 0; i < quantos; i++) {
        const data = somaDias(de, i);
        const reservas = agendaDoDia(data, carimbos)
          .filter((r) => r.estado !== "cancelada")
          .sort((a, b) => a.inicio.localeCompare(b.inicio));

        dias.push({
          data,
          porExtenso: porExtenso(data),
          expediente: CFG.expediente[String(diaDaSemana(data))] || [],
          reservas,
          bloqueios: bloqueios().filter((b) => b.data === data)
        });
      }

      const previsto = dias.reduce((soma, d) =>
        soma + d.reservas.reduce((s, r) => s + (r.preco || 0), 0), 0);

      return { de, agora, dias, previsto };
    }

    if (rota === "bloquear") {
      const de = paraMin(corpo.inicio), ate = paraMin(corpo.fim);
      if (!(ate > de)) throw new Error("Horário inválido.");

      const batendo = agendaDoDia(corpo.data, estados()).filter(
        (r) => r.estado === "marcada" && de < paraMin(r.fim) && paraMin(r.inicio) < ate
      );
      if (batendo.length && !corpo.mesmoAssim) {
        const e = new Error("Tem cliente marcado nesse intervalo.");
        e.status = 409;
        e.corpo = {
          erro: e.message,
          conflito: batendo.map((r) => ({
            codigo: r.codigo, nome: r.nome, inicio: r.inicio, telefone: r.telefone
          }))
        };
        throw e;
      }

      guardaGaveta(CHAVE_BLOQ, bloqueios().concat({
        id: codigoNovo(),
        data: corpo.data,
        inicio: paraHora(de),
        fim: paraHora(ate),
        motivo: String(corpo.motivo || "").slice(0, 60) || "indisponível"
      }));
      return { ok: true };
    }

    if (rota === "liberar") {
      guardaGaveta(CHAVE_BLOQ, bloqueios().filter((b) => b.id !== corpo.id));
      return { ok: true };
    }

    if (rota === "estado") {
      const carimbos = estados();
      carimbos[corpo.codigo] = corpo.estado;
      guardaGaveta(CHAVE_ESTADO, carimbos);
      return { ok: true, codigo: corpo.codigo, estado: corpo.estado };
    }

    throw new Error("Essa parte só funciona com o servidor instalado.");
  };
})();
