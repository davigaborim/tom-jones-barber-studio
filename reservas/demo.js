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

  // sorteio preso à data: mesma data, mesma agenda, sempre
  function embaralhado(semente) {
    let x = 0;
    for (const letra of semente) x = (x * 31 + letra.charCodeAt(0)) % 100000;
    return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
  }

  function ocupadosDoDia(data) {
    const presos = [];
    const faixas = CFG.expediente[String(diaDaSemana(data))] || [];
    if (!faixas.length) return presos;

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
    for (const r of minhasReservas()) {
      if (r.data === data) presos.push({ de: paraMin(r.inicio), ate: paraMin(r.fim) });
    }
    return presos;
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

    throw new Error("Essa parte só funciona com o servidor instalado.");
  };
})();
