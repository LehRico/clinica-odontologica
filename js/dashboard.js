// Guardam os dados buscados mais recentemente, para recalcular tudo
// localmente sempre que o filtro de especialidade mudar, sem precisar
// buscar de novo no servidor a cada clique.
let consultasCarregadasDashboard = [];
let pacientesCarregadosDashboard = [];
let dentistasCarregadosDashboard = [];
let procedimentosCarregadosDashboard = [];

// Especialidade selecionada no filtro de chips ("todas" = sem filtro).
let especialidadeSelecionada = "todas";

const ESPECIALIDADES = ["clínico geral", "ortodontia", "endodontia", "implantodontia"];

/**
 * Busca todos os dados necessários (consultas, pacientes, dentistas, procedimentos)
 * e dispara a primeira renderização do dashboard.
 */
async function carregarDashboard() {
  const areaEstado = document.getElementById("estado-dashboard");
  areaEstado.innerHTML = `<p class="carregando">Carregando painel...</p>`;

  try {
    [
      consultasCarregadasDashboard,
      pacientesCarregadosDashboard,
      dentistasCarregadosDashboard,
      procedimentosCarregadosDashboard,
    ] = await Promise.all([buscarConsultas(), buscarPacientes(), buscarDentistas(), buscarProcedimentos()]);
  } catch (erro) {
    areaEstado.innerHTML = "";
    mostrarErro(erro.message);
    return;
  }

  areaEstado.innerHTML = "";

  renderizarChipsEspecialidade();
  renderizarDashboard();
}

/* ============================================================
   FILTRO POR ESPECIALIDADE (chips)
   ============================================================ */

function renderizarChipsEspecialidade() {
  const areaChips = document.getElementById("chips-especialidade");

  const opcoes = ["todas", ...ESPECIALIDADES];

  areaChips.innerHTML = opcoes
    .map((especialidade) => {
      const rotulo = especialidade === "todas" ? "Todas" : especialidade;
      const classeSelecionado = especialidade === especialidadeSelecionada ? "selecionado" : "";
      return `<button type="button" class="chip ${classeSelecionado}" onclick="selecionarEspecialidade('${especialidade}')">${rotulo}</button>`;
    })
    .join("");
}

function selecionarEspecialidade(especialidade) {
  especialidadeSelecionada = especialidade;
  renderizarChipsEspecialidade();
  renderizarDashboard();
}

/* ============================================================
   RENDERIZAÇÃO GERAL
   ============================================================ */

/**
 * Recalcula e desenha todas as seções do dashboard. Cards de status e taxa
 * de cancelamento sempre usam TODAS as consultas (não filtram por
 * especialidade); faturamento e rankings usam só as consultas cujo
 * dentista pertence à especialidade selecionada (ou todas, se "todas").
 */
function renderizarDashboard() {
  if (consultasCarregadasDashboard.length === 0) {
    document.getElementById("cards-status").innerHTML = `<p class="mensagem-vazia">Nenhum dado disponível.</p>`;
    document.getElementById("cards-financeiro").innerHTML = "";
    document.getElementById("tabela-faturamento-dentista").innerHTML = "";
    document.getElementById("podio-pacientes").innerHTML = "";
    document.getElementById("tabela-ranking-pacientes").innerHTML = "";
    document.getElementById("tabela-ranking-procedimentos").innerHTML = "";
    return;
  }

  renderizarCardsStatus(consultasCarregadasDashboard);
  renderizarCardFaturamentoETaxa();
  renderizarFaturamentoPorDentista();
  renderizarRankingPacientes();
  renderizarRankingProcedimentos();
}

// Consultas cujo dentista pertence à especialidade selecionada (ou todas, se "todas").
function consultasFiltradasPorEspecialidade() {
  if (especialidadeSelecionada === "todas") {
    return consultasCarregadasDashboard;
  }

  return consultasCarregadasDashboard.filter((consulta) => {
    const dentista = dentistasCarregadosDashboard.find((d) => String(d.id) === String(consulta.dentistaId));
    return dentista && dentista.especialidade === especialidadeSelecionada;
  });
}

/* ============================================================
   CARDS DE CONTAGEM POR STATUS (não filtram por especialidade)
   ============================================================ */

function renderizarCardsStatus(consultas) {
  const totalAgendadas = consultas.filter((c) => c.status === "agendada").length;
  const totalRealizadas = consultas.filter((c) => c.status === "realizada").length;
  const totalCanceladas = consultas.filter((c) => c.status === "cancelada").length;

  document.getElementById("cards-status").innerHTML = `
    <div class="card-metrica">
      <div class="rotulo">Agendadas</div>
      <div class="valor">${totalAgendadas}</div>
    </div>
    <div class="card-metrica oliva">
      <div class="rotulo">Realizadas</div>
      <div class="valor">${totalRealizadas}</div>
    </div>
    <div class="card-metrica vinho">
      <div class="rotulo">Canceladas</div>
      <div class="valor">${totalCanceladas}</div>
    </div>
  `;
}

/* ============================================================
   FATURAMENTO TOTAL + TAXA DE CANCELAMENTO
   ============================================================ */

// Soma o valor de todos os procedimentos vinculados a uma lista de consultas "realizada".
function calcularFaturamento(consultas) {
  const idsConsultasRealizadas = consultas.filter((c) => c.status === "realizada").map((c) => String(c.id));

  return procedimentosCarregadosDashboard
    .filter((proc) => idsConsultasRealizadas.includes(String(proc.consultaId)))
    .reduce((soma, proc) => soma + proc.valor, 0);
}

function renderizarCardFaturamentoETaxa() {
  const consultasFiltradas = consultasFiltradasPorEspecialidade();
  const existeConsultaRealizada = consultasFiltradas.some((c) => c.status === "realizada");
  const faturamentoTotal = calcularFaturamento(consultasFiltradas);

  // Taxa de cancelamento sempre considera TODAS as consultas, sem filtro de especialidade.
  const totalConsultas = consultasCarregadasDashboard.length;
  const totalCanceladas = consultasCarregadasDashboard.filter((c) => c.status === "cancelada").length;
  const taxaCancelamento = totalConsultas > 0 ? (totalCanceladas / totalConsultas) * 100 : 0;

  // Sem nenhuma consulta "realizada" no filtro atual, não há dado de faturamento
  // a mostrar — exibe o aviso em vez de "R$ 0,00", que sugeriria um cálculo válido.
  const valorFaturamento = existeConsultaRealizada
    ? `R$ ${formatarMoeda(faturamentoTotal)}`
    : "Nenhum dado disponível";

  document.getElementById("cards-financeiro").innerHTML = `
    <div class="card-metrica oliva">
      <div class="rotulo">Faturamento total</div>
      <div class="valor">${valorFaturamento}</div>
    </div>
    <div class="card-metrica vinho">
      <div class="rotulo">Taxa de cancelamento</div>
      <div class="valor">${taxaCancelamento.toFixed(1)}%</div>
    </div>
  `;
}

/* ============================================================
   FATURAMENTO POR DENTISTA
   ============================================================ */

function renderizarFaturamentoPorDentista() {
  const corpoTabela = document.getElementById("tabela-faturamento-dentista");

  // Ao filtrar por especialidade, só faz sentido listar os dentistas daquela especialidade.
  const dentistasParaExibir =
    especialidadeSelecionada === "todas"
      ? dentistasCarregadosDashboard
      : dentistasCarregadosDashboard.filter((d) => d.especialidade === especialidadeSelecionada);

  if (dentistasParaExibir.length === 0) {
    corpoTabela.innerHTML = `<tr><td colspan="3" class="mensagem-vazia">Nenhum dado disponível.</td></tr>`;
    return;
  }

  // Calcula o faturamento de cada dentista e ordena do maior para o menor.
  const dentistasComFaturamento = dentistasParaExibir
    .map((dentista) => {
      const consultasDoDentista = consultasCarregadasDashboard.filter(
        (c) => String(c.dentistaId) === String(dentista.id)
      );
      return { dentista, faturamento: calcularFaturamento(consultasDoDentista) };
    })
    .sort((a, b) => b.faturamento - a.faturamento);

  const linhas = dentistasComFaturamento.map(
    ({ dentista, faturamento }) => `
      <tr>
        <td>${dentista.nome}</td>
        <td>${dentista.especialidade}</td>
        <td>R$ ${formatarMoeda(faturamento)}</td>
      </tr>
    `
  );

  corpoTabela.innerHTML = linhas.join("");
}

/* ============================================================
   RANKING DE PACIENTES (pódio top 3 + lista do 4º em diante)
   ============================================================ */

function renderizarRankingPacientes() {
  // O ranking considera apenas pacientes ativos: uma consulta realizada de um
  // paciente que foi inativado depois não deve contar para o ranking atual.
  const consultasFiltradas = consultasFiltradasPorEspecialidade().filter((consulta) => {
    if (consulta.status !== "realizada") return false;
    const paciente = pacientesCarregadosDashboard.find((p) => String(p.id) === String(consulta.pacienteId));
    return paciente && paciente.ativo === true;
  });

  // Conta quantas consultas realizadas cada paciente tem, dentro do filtro atual.
  const contagemPorPaciente = {};
  consultasFiltradas.forEach((consulta) => {
    const chave = String(consulta.pacienteId);
    contagemPorPaciente[chave] = (contagemPorPaciente[chave] || 0) + 1;
  });

  // Monta a lista de {paciente, quantidade}, ordenada da maior para a menor quantidade.
  const ranking = Object.keys(contagemPorPaciente)
    .map((pacienteId) => {
      const paciente = pacientesCarregadosDashboard.find((p) => String(p.id) === pacienteId);
      return { nome: paciente ? paciente.nome : "Paciente não encontrado", quantidade: contagemPorPaciente[pacienteId] };
    })
    .sort((a, b) => b.quantidade - a.quantidade);

  renderizarPodioPacientes(ranking.slice(0, 3));
  renderizarListaRankingPacientes(ranking.slice(3));
}

// Desenha o pódio (1º, 2º e 3º lugares), mostrando só as posições que existirem.
function renderizarPodioPacientes(top3) {
  const areaPodio = document.getElementById("podio-pacientes");

  if (top3.length === 0) {
    areaPodio.innerHTML = `<p class="mensagem-vazia">Nenhum dado disponível.</p>`;
    return;
  }

  // Cada posição do pódio só é desenhada se houver um paciente para ela.
  const colunas = top3
    .map((item, indice) => {
      const posicao = indice + 1; // 0 -> 1º lugar, 1 -> 2º lugar, 2 -> 3º lugar
      return `
        <div class="podio-coluna lugar-${posicao}">
          <div class="podio-nome">${item.nome}</div>
          <div class="podio-contagem">${item.quantidade} consulta${item.quantidade !== 1 ? "s" : ""}</div>
          <div class="podio-bloco">${posicao}º</div>
        </div>
      `;
    })
    .join("");

  areaPodio.innerHTML = colunas;
}

// Desenha a lista do 4º colocado em diante.
function renderizarListaRankingPacientes(restante) {
  const corpoTabela = document.getElementById("tabela-ranking-pacientes");

  if (restante.length === 0) {
    corpoTabela.innerHTML = "";
    return;
  }

  const linhas = restante.map((item, indice) => {
    const posicao = indice + 4; // a lista começa no 4º lugar
    return `
      <tr>
        <td>${posicao}º</td>
        <td>${item.nome}</td>
        <td>${item.quantidade}</td>
      </tr>
    `;
  });

  corpoTabela.innerHTML = linhas.join("");
}

/* ============================================================
   RANKING DE PROCEDIMENTOS MAIS REALIZADOS (top 5)
   ============================================================ */

function renderizarRankingProcedimentos() {
  const corpoTabela = document.getElementById("tabela-ranking-procedimentos");

  const consultasFiltradas = consultasFiltradasPorEspecialidade().filter((c) => c.status === "realizada");
  const idsConsultasRealizadas = consultasFiltradas.map((c) => String(c.id));

  const procedimentosRealizados = procedimentosCarregadosDashboard.filter((proc) =>
    idsConsultasRealizadas.includes(String(proc.consultaId))
  );

  // Conta quantas vezes cada descrição de procedimento aparece.
  const contagemPorDescricao = {};
  procedimentosRealizados.forEach((proc) => {
    contagemPorDescricao[proc.descricao] = (contagemPorDescricao[proc.descricao] || 0) + 1;
  });

  const ranking = Object.keys(contagemPorDescricao)
    .map((descricao) => ({ descricao, quantidade: contagemPorDescricao[descricao] }))
    .sort((a, b) => b.quantidade - a.quantidade)
    .slice(0, 5); // top 5 mais frequentes

  if (ranking.length === 0) {
    corpoTabela.innerHTML = `<tr><td colspan="2" class="mensagem-vazia">Nenhum dado disponível.</td></tr>`;
    return;
  }

  const linhas = ranking.map(
    (item) => `
      <tr>
        <td>${item.descricao}</td>
        <td>${item.quantidade}</td>
      </tr>
    `
  );

  corpoTabela.innerHTML = linhas.join("");
}

// Carrega o dashboard assim que a página é aberta.
carregarDashboard();
