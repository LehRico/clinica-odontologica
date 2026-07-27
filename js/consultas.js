// Guardam os dados buscados mais recentemente, para não precisar buscar de novo
// no servidor toda vez que precisamos só consultar informações em memória
// (ex: achar o nome de um paciente, verificar conflito de horário).
let consultasCarregadas = [];
let pacientesCarregados = [];
let dentistasCarregados = [];

/**
 * Busca consultas, pacientes e dentistas no servidor (em paralelo) e
 * renderiza a tabela da tela de Consultas.
 */
async function carregarConsultas() {
  const corpoTabela = document.getElementById("tabela-consultas");
  const areaEstado = document.getElementById("estado-consultas");

  areaEstado.innerHTML = `<p class="carregando">Carregando consultas...</p>`;
  corpoTabela.innerHTML = "";

  try {
    // Promise.all busca os três recursos ao mesmo tempo, em vez de um após o outro.
    [consultasCarregadas, pacientesCarregados, dentistasCarregados] = await Promise.all([
      buscarConsultas(),
      buscarPacientes(),
      buscarDentistas(),
    ]);
  } catch (erro) {
    areaEstado.innerHTML = "";
    mostrarErro(erro.message);
    return;
  }

  areaEstado.innerHTML = "";

  if (consultasCarregadas.length === 0) {
    corpoTabela.innerHTML = `
      <tr>
        <td colspan="5" class="mensagem-vazia">Nenhuma consulta cadastrada ainda.</td>
      </tr>
    `;
    document.getElementById("paginacao-consultas").innerHTML = "";
    return;
  }

  // Sempre que os dados terminam de carregar, volta para a página 1 e reaplica a busca atual.
  paginaAtual = 1;
  atualizarTabelaConsultas();
}

/**
 * Monta e insere as linhas da tabela a partir de uma lista de consultas já filtrada/paginada.
 * Separado de carregarConsultas() para podermos reaproveitar ao filtrar (busca) e paginar.
 *
 * @param {Array} consultas - lista de consultas a exibir (já filtrada e fatiada para a página atual)
 */
function renderizarLinhasConsultas(consultas) {
  const corpoTabela = document.getElementById("tabela-consultas");

  if (consultas.length === 0) {
    corpoTabela.innerHTML = `
      <tr>
        <td colspan="5" class="mensagem-vazia">Nenhuma consulta encontrada para essa busca.</td>
      </tr>
    `;
    return;
  }

  const linhas = consultas.map((consulta) => {
    const paciente = pacientesCarregados.find((p) => String(p.id) === String(consulta.pacienteId));
    const dentista = dentistasCarregados.find((d) => String(d.id) === String(consulta.dentistaId));

    // Data/hora vem no formato "2026-08-01T11:00" (do input datetime-local).
    const [dataIso, hora] = consulta.dataHora.split("T");
    const dataHoraFormatada = `${formatarDataBR(dataIso)} às ${hora}`;

    // Os botões sempre aparecem (visual consistente entre linhas), mas ficam
    // desabilitados e apagados quando a consulta não está mais "agendada"
    // (realizada/cancelada são somente leitura, sem nenhuma ação disponível).
    const podeAgir = consulta.status === "agendada";
    const desabilitado = podeAgir ? "" : "disabled";

    const botoesAcao = `
      <button class="botao botao-secundario botao-pequeno" ${desabilitado} onclick="abrirEdicaoConsulta('${consulta.id}')">Editar</button>
      <button class="botao botao-sucesso botao-pequeno" ${desabilitado} onclick="concluirConsultaClick('${consulta.id}')">Concluir</button>
      <button class="botao botao-perigo botao-pequeno" ${desabilitado} onclick="cancelarConsultaClick('${consulta.id}')">Cancelar</button>
    `;

    return `
      <tr>
        <td>${paciente ? paciente.nome : "Paciente não encontrado"}</td>
        <td>${dentista ? dentista.nome : "Dentista não encontrado"}</td>
        <td>${dataHoraFormatada}</td>
        <td><span class="badge ${consulta.status}">${consulta.status}</span></td>
        <td class="acoes-tabela">${botoesAcao}</td>
      </tr>
    `;
  });

  corpoTabela.innerHTML = linhas.join("");
}

/* ============================================================
   BUSCA + PAGINAÇÃO
   ============================================================ */

const CONSULTAS_POR_PAGINA = 10;
let paginaAtual = 1;

/**
 * Filtra a lista de consultas carregadas pelo texto digitado na busca,
 * comparando com o nome do paciente e do nome do dentista de cada consulta.
 *
 * @param {string} termo - texto digitado no campo de busca
 * @returns {Array} consultas cujo paciente ou dentista contém o termo buscado
 */
function filtrarConsultas(termo) {
  const termoNormalizado = termo.trim().toLowerCase();

  // Sem termo de busca, devolve a lista completa.
  if (termoNormalizado === "") {
    return consultasCarregadas;
  }

  return consultasCarregadas.filter((consulta) => {
    const paciente = pacientesCarregados.find((p) => String(p.id) === String(consulta.pacienteId));
    const dentista = dentistasCarregados.find((d) => String(d.id) === String(consulta.dentistaId));

    const nomePaciente = paciente ? paciente.nome.toLowerCase() : "";
    const nomeDentista = dentista ? dentista.nome.toLowerCase() : "";

    return nomePaciente.includes(termoNormalizado) || nomeDentista.includes(termoNormalizado);
  });
}

/**
 * Recalcula a lista filtrada, fatia para a página atual, renderiza a tabela
 * e monta os controles de paginação. É a função central chamada sempre que
 * a busca ou a página mudam.
 */
function atualizarTabelaConsultas() {
  const termo = document.getElementById("busca-consultas").value;
  const consultasFiltradas = filtrarConsultas(termo);

  const totalPaginas = Math.max(1, Math.ceil(consultasFiltradas.length / CONSULTAS_POR_PAGINA));

  // Garante que a página atual nunca fique fora do intervalo válido
  // (ex: se o usuário estava na página 3 e a busca passou a ter só 1 página).
  if (paginaAtual > totalPaginas) {
    paginaAtual = totalPaginas;
  }

  const inicio = (paginaAtual - 1) * CONSULTAS_POR_PAGINA;
  const fim = inicio + CONSULTAS_POR_PAGINA;
  const consultasDaPagina = consultasFiltradas.slice(inicio, fim);

  renderizarLinhasConsultas(consultasDaPagina);
  renderizarPaginacao(totalPaginas);
}

/**
 * Monta os controles de "Anterior / Página X de Y / Próxima" dentro de #paginacao-consultas.
 *
 * @param {number} totalPaginas
 */
function renderizarPaginacao(totalPaginas) {
  const areaPaginacao = document.getElementById("paginacao-consultas");

  // Com uma página só, não faz sentido mostrar controles de navegação.
  if (totalPaginas <= 1) {
    areaPaginacao.innerHTML = "";
    return;
  }

  const desabilitarAnterior = paginaAtual === 1 ? "disabled" : "";
  const desabilitarProxima = paginaAtual === totalPaginas ? "disabled" : "";

  areaPaginacao.innerHTML = `
    <button class="botao botao-secundario botao-pequeno" ${desabilitarAnterior} onclick="mudarPaginaConsultas(-1)">Anterior</button>
    <span>Página ${paginaAtual} de ${totalPaginas}</span>
    <button class="botao botao-secundario botao-pequeno" ${desabilitarProxima} onclick="mudarPaginaConsultas(1)">Próxima</button>
  `;
}

// Avança ou volta uma página (delta é 1 ou -1) e re-renderiza.
function mudarPaginaConsultas(delta) {
  paginaAtual += delta;
  atualizarTabelaConsultas();
}

// Sempre que o usuário digita na busca, volta para a página 1 e refiltra.
document.getElementById("busca-consultas").addEventListener("input", function () {
  paginaAtual = 1;
  atualizarTabelaConsultas();
});

// Carrega a tabela assim que a página é aberta.
carregarConsultas();

/* ============================================================
   MODAL DE CADASTRO / EDIÇÃO
   ============================================================ */

const modalConsulta = document.getElementById("modal-consulta");
const formConsulta = document.getElementById("form-consulta");
const tituloModalConsulta = document.getElementById("titulo-modal-consulta");

// Lista de procedimentos sendo montada no formulário (antes de salvar a consulta).
let procedimentosDoFormulario = [];

/**
 * Preenche o <select> de pacientes só com os que estão ativos
 * (paciente inativo não pode ser selecionado para uma nova consulta).
 *
 * @param {string|null} idParaManterMesmoInativo - ao editar uma consulta cujo
 * paciente foi inativado depois, ainda precisamos mostrá-lo no select para
 * não perder a seleção existente. Esse parâmetro garante que ele apareça.
 */
function preencherSelectPacientes(idParaManterMesmoInativo = null) {
  const selectPaciente = document.getElementById("consulta-paciente");

  const pacientesParaExibir = pacientesCarregados.filter(
    (paciente) => paciente.ativo === true || String(paciente.id) === String(idParaManterMesmoInativo)
  );

  selectPaciente.innerHTML = pacientesParaExibir
    .map((paciente) => `<option value="${paciente.id}">${paciente.nome}</option>`)
    .join("");
}

/**
 * Preenche o <select> de dentistas, mostrando nome e especialidade juntos
 * para facilitar a escolha (ex: "Dra. Beatriz Campos - clínico geral").
 */
function preencherSelectDentistas() {
  const selectDentista = document.getElementById("consulta-dentista");

  selectDentista.innerHTML = dentistasCarregados
    .map((dentista) => `<option value="${dentista.id}">${dentista.nome} - ${dentista.especialidade}</option>`)
    .join("");
}

// Abre o modal em modo "nova consulta", com os selects prontos e o formulário limpo.
function abrirModalNovaConsulta() {
  // Sem paciente ativo ou sem dentista cadastrado não há como montar uma
  // consulta válida: avisa o usuário e orienta a cadastrar antes, em vez de
  // abrir um formulário com um select vazio silencioso.
  const existePacienteAtivo = pacientesCarregados.some((paciente) => paciente.ativo === true);
  if (!existePacienteAtivo) {
    mostrarAviso("Não há pacientes ativos cadastrados. Cadastre um paciente antes de agendar uma consulta.");
    return;
  }
  if (dentistasCarregados.length === 0) {
    mostrarAviso("Não há dentistas cadastrados. Cadastre um dentista antes de agendar uma consulta.");
    return;
  }

  formConsulta.reset();
  document.getElementById("consulta-id").value = "";
  procedimentosDoFormulario = [];

  preencherSelectPacientes();
  preencherSelectDentistas();
  renderizarListaProcedimentos();

  tituloModalConsulta.textContent = "Nova consulta";
  modalConsulta.classList.remove("oculto");
}

// Fecha o modal, usado tanto pelo botão "Cancelar" quanto após salvar com sucesso.
function fecharModalConsulta() {
  modalConsulta.classList.add("oculto");
}

/**
 * Desenha a lista de procedimentos já adicionados no formulário,
 * cada um com um botão para removê-lo antes de salvar.
 */
function renderizarListaProcedimentos() {
  const lista = document.getElementById("lista-procedimentos");

  if (procedimentosDoFormulario.length === 0) {
    lista.innerHTML = `<p class="mensagem-vazia">Nenhum procedimento adicionado ainda.</p>`;
    return;
  }

  lista.innerHTML = procedimentosDoFormulario
    .map((proc, indice) => `
      <div class="item-procedimento">
        <span>${proc.descricao} — R$ ${formatarMoeda(proc.valor)}</span>
        <button type="button" onclick="removerProcedimentoDoFormulario(${indice})">Remover</button>
      </div>
    `)
    .join("");
}

/**
 * Preenche o formulário com os dados da consulta escolhida (incluindo os
 * procedimentos já cadastrados nela) e abre o modal em modo "edição".
 */
async function abrirEdicaoConsulta(id) {
  const consulta = consultasCarregadas.find((c) => String(c.id) === String(id));

  // Busca todos os procedimentos e filtra só os que pertencem a esta consulta.
  let todosProcedimentos;
  try {
    todosProcedimentos = await buscarProcedimentos();
  } catch (erro) {
    mostrarErro(erro.message);
    return;
  }

  procedimentosDoFormulario = todosProcedimentos
    .filter((proc) => String(proc.consultaId) === String(consulta.id))
    .map((proc) => ({ descricao: proc.descricao, valor: proc.valor }));

  // Preenche os selects, garantindo que o paciente atual apareça mesmo se estiver inativo.
  preencherSelectPacientes(consulta.pacienteId);
  preencherSelectDentistas();
  renderizarListaProcedimentos();

  document.getElementById("consulta-id").value = consulta.id;
  document.getElementById("consulta-paciente").value = consulta.pacienteId;
  document.getElementById("consulta-dentista").value = consulta.dentistaId;
  document.getElementById("consulta-datahora").value = consulta.dataHora;

  tituloModalConsulta.textContent = "Editar consulta";
  modalConsulta.classList.remove("oculto");
}

// Liga o botão "+ Nova consulta" à abertura do modal em modo criação.
document.getElementById("btn-nova-consulta").addEventListener("click", abrirModalNovaConsulta);

// Liga o botão "Cancelar" do formulário ao fechamento do modal.
document.getElementById("btn-cancelar-consulta").addEventListener("click", fecharModalConsulta);

/*=ADICIONAR/REMOVER PROCEDIMENTOS NO FORMULARIO=*/

// Liga o botão "Adicionar" (dentro do modal) à inclusão de um procedimento na lista
document.getElementById("btn-adicionar-procedimento").addEventListener("click", function () {
  const campoDescricao = document.getElementById("procedimento-descricao")
  const campoValor = document.getElementById("procedimento-valor")
  const descricao = campoDescricao.value.trim()
  const valor = Number(campoValor.value)

  //validação: descrição não pode ficar vazia
  if(descricao === ''){
    mostrarErro("Informe a descrição do procedimento.")
    return
  }

  //validação: valor precisa ser maior que zero.  Cobre dois casos de uma vez: valor zero/negativo, e valor não numérico (se o campo estiver vazio, Number("") é 0, e se tiver texto inválido, vira NaN — e qualquer comparação com NaN usando > dá false, então !(false) vira true e bloqueia certinho).
  if(!(valor >0)){
    mostrarErro("O valor do procedimento precisa ser maior que zero")
    return
  }

  procedimentosDoFormulario.push({ descricao, valor})
  renderizarListaProcedimentos()

  //Limpa os campos para o próximo procedimento a ser adicionado
  campoDescricao.value = ''
  campoValor.value =''
})

//Remove um procedimento da lista do formulário, pelo indice
function removerProcedimentoDoFormulario(indice){
  procedimentosDoFormulario.splice(indice, 1)
  renderizarListaProcedimentos()
}

/*==============ENVIO DO FORMULÁRIO==============*/
/*          (criar e editar consulta)            */

formConsulta.addEventListener("submit", async function(event){
  event.preventDefault()

  const idDigitado = document.getElementById("consulta-id").value
  const pacienteId = document.getElementById("consulta-paciente").value
  const dentistaId = document.getElementById("consulta-dentista").value
  const dataHora = document.getElementById("consulta-datahora").value

  const estaEditando = idDigitado !== ''
  const idSendoEditado = estaEditando ? idDigitado : null

  // Se o usuário começou a preencher um procedimento (descrição OU valor) mas
  // não clicou em "Adicionar", isso não pode ser salvo silenciosamente nem
  // ignorado: bloqueamos e pedimos para adicionar ou limpar os campos.
  const descricaoProcPendente = document.getElementById("procedimento-descricao").value.trim()
  const valorProcPendente = document.getElementById("procedimento-valor").value.trim()

  if (descricaoProcPendente !== "" || valorProcPendente !== "") {
    mostrarErro('Há um procedimento não adicionado. Clique em "Adicionar" ou limpe os campos de procedimento antes de salvar.')
    return
  }

  //validação: paciente e dentista precisa estar selecionados
  if(pacienteId === '' || dentistaId === ''){
    mostrarErro("Selecione um paciente e um dentista antes de salvar")
    return
  }

  //validação: data e hora precisa estar preenchida
  if(dataHora === ''){
    mostrarErro("Selecione a data e a hora da consulta")
    return
  }

  //validação: não pode agendar consulta em data/hora que já passou
  if(new Date(dataHora) < new Date()){
    mostrarErro("Não é possível agendar uma consulta em uma data/hora que já passou.")
    return
  }

  //validação: conflito de horário para o mesmo dentista — precisa de pelo menos
  //30 minutos de intervalo em relação a qualquer outra consulta "agendada" dele no mesmo dia.
  const dataHoraNova = new Date(dataHora)
  const conflito = consultasCarregadas.some((c) => {
    // Ignora consultas de outro dentista, a própria consulta sendo editada,
    // e consultas que não estão mais "agendada" (canceladas/realizadas não ocupam agenda).
    if (String(c.dentistaId) !== String(dentistaId)) return false
    if (String(c.id) === String(idSendoEditado)) return false
    if (c.status !== "agendada") return false

    const diferencaMinutos = Math.abs(dataHoraNova - new Date(c.dataHora)) / 60000
    return diferencaMinutos < 30
  })
  if(conflito){
    mostrarErro("Este dentista precisa de pelo menos 30 minutos de intervalo entre consultas.")
    return
  }

  //Monta o objeto da consulta. Consulta novas sempre nascem como 'agendadas'
  const dadosConsulta ={
    pacienteId,
    dentistaId,
    dataHora,
    status: estaEditando
      ? consultasCarregadas.find((c)=> String(c.id) === String(idSendoEditado)).status : "agendada"
  }

  try{
    if(estaEditando) {
      await atualizarConsulta(idSendoEditado, dadosConsulta)

      // Sincroniza os procedimentos: remove todos os que já existiam para esta
      // consulta e recria a partir do que está em procedimentosDoFormulario.
      // É a forma mais simples de refletir adições/remoções feitas no formulário.
      const procedimentosExistentes = await buscarProcedimentos();
      const procedimentosDaConsulta = procedimentosExistentes.filter(
        (proc) => String(proc.consultaId) === String(idSendoEditado)
      );
      for (const proc of procedimentosDaConsulta) {
        await excluirProcedimento(proc.id);
      }
      for (const proc of procedimentosDoFormulario) {
        await criarProcedimento({ consultaId: idSendoEditado, descricao: proc.descricao, valor: proc.valor });
      }
    } else {
      //Cria a consulta primeiro, para descobrir o id gerado pelo servidor e então cria cada procedimento já vinculado a esse id
      const consultaCriada = await criarConsulta(dadosConsulta)
      for(const proc of procedimentosDoFormulario){
        await criarProcedimento({ consultaId: consultaCriada.id, descricao: proc.descricao, valor: proc.valor})
      }
    }
  } catch(erro){
    mostrarErro(erro.message)
    return
  }

  fecharModalConsulta()
  await carregarConsultas()
  mostrarSucesso("Consulta salva com sucesso")
})

/* ============================================================
   CONCLUIR CONSULTA
   ============================================================ */

async function concluirConsultaClick(id) {
  const consulta = consultasCarregadas.find((c) => String(c.id) === String(id));

  // Antes de concluir, verifica se a consulta tem pelo menos 1 procedimento cadastrado.
  let procedimentos;
  try {
    procedimentos = await buscarProcedimentos();
  } catch (erro) {
    mostrarErro(erro.message);
    return;
  }

  const temProcedimento = procedimentos.some((proc) => String(proc.consultaId) === String(id));

  if (!temProcedimento) {
    mostrarAviso("Não é possível concluir esta consulta: adicione pelo menos um procedimento antes.");
    return;
  }

  const confirmado = await confirmarAcao("Deseja realmente marcar esta consulta como realizada?");
  if (!confirmado) {
    return;
  }

  const dadosAtualizados = {
    pacienteId: consulta.pacienteId,
    dentistaId: consulta.dentistaId,
    dataHora: consulta.dataHora,
    status: "realizada",
  };

  try {
    await atualizarConsulta(id, dadosAtualizados);
  } catch (erro) {
    mostrarErro(erro.message);
    return;
  }

  await carregarConsultas();
  mostrarSucesso("Consulta concluída com sucesso.");
}

/* ============================================================
   CANCELAR CONSULTA
   ============================================================ */

async function cancelarConsultaClick(id) {
  const consulta = consultasCarregadas.find((c) => String(c.id) === String(id));

  const confirmado = await confirmarAcao("Deseja realmente cancelar esta consulta?");
  if (!confirmado) {
    return;
  }

  const dadosAtualizados = {
    pacienteId: consulta.pacienteId,
    dentistaId: consulta.dentistaId,
    dataHora: consulta.dataHora,
    status: "cancelada",
  };

  try {
    await atualizarConsulta(id, dadosAtualizados);
  } catch (erro) {
    mostrarErro(erro.message);
    return;
  }

  await carregarConsultas();
  mostrarSucesso("Consulta cancelada com sucesso.");
}