/* ==========================================================================
   O ENFEITE — tudo que depende de biblioteca mora aqui.

     GSAP + ScrollTrigger  o corte na tela e as entradas
     Lenis                 a rolagem com inércia
     SplitType             o título letra por letra
     Vanilla-tilt          os cartões de corte inclinando no mouse

   Se qualquer uma não carregar (CDN fora do ar, internet ruim, celular
   antigo), este arquivo desiste na primeira linha e a página continua
   inteira e navegável, só sem movimento. É por isso que nada de
   essencial pode entrar aqui.
   ========================================================================== */
(function () {
  "use strict";

  var semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (semMovimento || !window.gsap || !window.ScrollTrigger) return;

  gsap.registerPlugin(ScrollTrigger);
  document.documentElement.classList.add("js-cena");

  /* ======================================================================
     1. A ROLAGEM
     O Lenis assume a rolagem e devolve o quadro para o GSAP. Sem passar o
     raf do Lenis pelo ticker do GSAP, as duas animações andam em relógios
     diferentes e o corte treme.
     ====================================================================== */

  var lenis = null;

  if (window.Lenis) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);

    // com a rolagem nativa desligada, âncora precisa de quem a leve
    [].forEach.call(document.querySelectorAll('a[href^="#"]'), function (a) {
      a.addEventListener("click", function (e) {
        var alvo = a.getAttribute("href");
        if (alvo === "#") { e.preventDefault(); lenis.scrollTo(0, { duration: 1 }); return; }
        var destino = document.querySelector(alvo);
        if (!destino) return;
        e.preventDefault();
        lenis.scrollTo(destino, { offset: -96, duration: 1.2 });
      });
    });

    // enquanto o menu de tela cheia está aberto, o fundo não rola
    document.addEventListener("menu", function (e) {
      if (e.detail && e.detail.aberto) lenis.stop(); else lenis.start();
    });
  }

  /* ======================================================================
     2. A ABERTURA
     O título sobe letra por letra de dentro da própria linha — por isso
     cada linha tem overflow escondido no CSS. O resto entra atrás dele,
     em cascata, para o olho ter uma ordem de leitura.
     ====================================================================== */

  var abertura = gsap.timeline({ defaults: { ease: "power3.out" } });

  /* Cada linha do título ganha um envelope que sobe de dentro do próprio
     recorte. O título NÃO é partido em letras de propósito: a palavra em
     itálico é pintada com um degradê recortado no texto, e qualquer span
     no meio dela apaga o degradê. */
  var linhas = [].map.call(document.querySelectorAll(".titulo__linha"), function (linha) {
    var mov = document.createElement("span");
    mov.className = "titulo__mov";
    while (linha.firstChild) mov.appendChild(linha.firstChild);
    linha.appendChild(mov);
    return mov;
  });

  if (linhas.length) {
    gsap.set(linhas, { yPercent: 116 });
    abertura.to(linhas, { yPercent: 0, duration: 1.1, stagger: 0.09, ease: "power4.out" }, 0.05);
  }

  /* O SplitType fica com os títulos de seção, que entram palavra por
     palavra quando a rolagem chega neles. */
  if (window.SplitType) {
    [].forEach.call(document.querySelectorAll(".cabeca h2, .duas h2"), function (h) {
      var partido = new SplitType(h, { types: "words" });
      gsap.from(partido.words, {
        yPercent: 55, opacity: 0, duration: .9, stagger: .08, ease: "power4.out",
        scrollTrigger: { trigger: h, start: "top 88%" }
      });
    });
  }

  abertura
    .from(".topo__pilula", { y: -70, opacity: 0, duration: .9 }, 0)
    .from(".hero__linha", { y: 26, opacity: 0, duration: .8 }, .55)
    .from(".hero .botoes .btn", { y: 26, opacity: 0, duration: .7, stagger: .09 }, .65)
    .from(".fatos li", { y: 18, opacity: 0, duration: .6, stagger: .07 }, .78)
    .from(".hero__lado .chapa", { y: 60, opacity: 0, scale: .96, duration: 1.1 }, .35)
    .from(".cartao", { y: 40, opacity: 0, duration: .9 }, .6)
    .from(".ticker", { opacity: 0, duration: .8 }, .9);

  /* parallax da abertura: a luz e a tesoura de fundo andam mais devagar
     que o texto, e é isso que dá profundidade sem custar nada */
  gsap.to(".hero__tesoura", {
    yPercent: 22, rotate: -8, ease: "none",
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
  });
  gsap.to(".halo--couro", {
    yPercent: 26, ease: "none",
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
  });
  gsap.to(".poste span", {
    yPercent: -14, ease: "none",
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
  });

  /* ======================================================================
     3. A FAIXA DE PREÇOS
     Para a faixa dar a volta sem emenda, os itens são copiados até passar
     de duas telas de largura; aí basta empurrar metade do trilho e voltar
     ao começo. A duração acompanha o comprimento, senão a faixa muda de
     velocidade quando a agenda devolve mais serviços.
     ====================================================================== */

  var trilho = document.querySelector("[data-ticker]");
  var giro = null;

  function montaFaixa() {
    if (!trilho) return;
    if (giro) { giro.kill(); gsap.set(trilho, { x: 0 }); }

    // desfaz a cópia anterior antes de medir de novo
    var originais = [].slice.call(trilho.children).filter(function (n) { return !n.dataset.copia; });
    [].slice.call(trilho.children).forEach(function (n) { if (n.dataset.copia) n.remove(); });
    if (!originais.length) return;

    var largura = trilho.scrollWidth;
    if (!largura) return;

    var voltas = Math.max(1, Math.ceil((innerWidth * 2) / largura));
    for (var i = 0; i < voltas; i++) {
      originais.forEach(function (n) {
        var copia = n.cloneNode(true);
        copia.dataset.copia = "1";
        trilho.appendChild(copia);
      });
    }

    var andar = largura;   // uma rodada dos itens originais
    giro = gsap.to(trilho, {
      x: -andar, duration: andar / 46, ease: "none", repeat: -1,
      modifiers: { x: function (v) { return (parseFloat(v) % andar) + "px"; } }
    });
  }

  montaFaixa();
  document.addEventListener("trocou", montaFaixa);
  addEventListener("resize", function () { clearTimeout(montaFaixa._t); montaFaixa._t = setTimeout(montaFaixa, 250); });

  /* ======================================================================
     4. O CORTE NA TELA
     A seção tem três telas de altura e o palco fica grudado no topo. A
     rolagem inteira vira um número de 0 a 1, e esse número é dividido em
     três tempos:

        0    → 0,50   a tesoura atravessa a tela e o fio acende
        0,50 → 0,86   as duas folhas de couro se afastam
        0,86 → 1      pausa, para dar tempo de ler o que apareceu

     O CSS faz o desenho; aqui só se escreve --p e --sep. Assim a mesma
     geometria vale para qualquer tela sem uma conta de ângulo em JS.
     ====================================================================== */

  var corte = document.querySelector(".corte");
  var palco = document.querySelector(".corte__palco");
  var tesoura = document.querySelector(".tesoura");

  if (corte && palco && tesoura) {
    var suave = gsap.parseEase("power2.inOut");

    var escreve = function (p) {
      var andou = Math.min(1, p / 0.5);
      var abriu = p <= 0.5 ? 0 : suave(Math.min(1, (p - 0.5) / 0.36));

      corte.style.setProperty("--p", andou.toFixed(4));
      corte.style.setProperty("--sep", abriu.toFixed(4));

      // a tesoura só existe enquanto está cortando
      tesoura.style.opacity = andou > 0.015 && andou < 0.995 ? 1 : 0;
      palco.classList.toggle("cortando", andou > 0.015 && andou < 0.995);
    };

    escreve(0);

    ScrollTrigger.create({
      trigger: corte,
      start: "top top",
      end: "bottom bottom",
      onUpdate: function (self) { escreve(self.progress); },
      onLeaveBack: function () { escreve(0); }
    });
  }

  /* ======================================================================
     5. OS CORTES INCLINANDO
     Só no mouse: no toque, inclinação atrapalha a rolagem.
     ====================================================================== */

  if (window.VanillaTilt && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    VanillaTilt.init(document.querySelectorAll("[data-inclina]"), {
      max: 7, speed: 700, glare: true, "max-glare": 0.18, scale: 1.02, gyroscope: false
    });
  }

  /* As fontes chegam depois do primeiro quadro e mudam a altura de tudo.
     Sem este recálculo, o corte começa alguns pixels fora do lugar. */
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { ScrollTrigger.refresh(); montaFaixa(); });
  }
})();
