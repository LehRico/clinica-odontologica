// Guarda a lista de dentistas buscada mais recentemente, para não precisar
// buscar de novo no servidor quando só queremos os dados de um dentista específico.
let dentistasCarregados = [];

/**
 * Busca os dentistas no servidor e renderiza a tabela da tela de Dentistas.
 * Trata os três estados possíveis: carregando, lista vazia e erro de rede.
 */
async function carregarDentistas(){
  const corpoTabela = document.getElementById("tabela-dentistas")
  const areaEstado = document.getElementById("estado-dentistas")

  areaEstado.innerHTML = `<p class="carregando">Carregando dentistas...</p>`
  corpoTabela.innerHTML = ''

  let dentistas
  try{
    dentistas = await buscarDentistas()
    dentistasCarregados = dentistas
  } catch (erro) {
    areaEstado.innerHTML = ''
    mostrarErro(erro.message)
    return
  }

  areaEstado.innerHTML = ''

  renderizarTabelaDentistas()
}

/**
 * Aplica o filtro de especialidade selecionado sobre dentistasCarregados
 * e desenha a tabela. Não busca nada no servidor — só re-renderiza a
 * partir dos dados já em memória.
 */
function renderizarTabelaDentistas(){
  const corpoTabela = document.getElementById("tabela-dentistas")
  const filtro = document.getElementById("filtro-especialidade-dentista").value

  const dentistasFiltrados = (filtro === "todas"
    ? dentistasCarregados
    : dentistasCarregados.filter((d) => d.especialidade === filtro)
  )
    // Ordena em ordem alfabética pelo nome (localeCompare respeita acentos do pt-BR).
    .slice()
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))

  if(dentistasCarregados.length === 0){
    corpoTabela.innerHTML =`
    <tr>
      <td colspan="4" class="mensagem-vazia">Nenhum dentista cadastrado ainda.</td>
    </tr>
    `
    return
  }

  if(dentistasFiltrados.length === 0){
    corpoTabela.innerHTML = `
    <tr>
      <td colspan="4" class="mensagem-vazia">Nenhum dentista encontrado para essa especialidade.</td>
    </tr>
    `
    return
  }

  //percorrer cada dentista da lista
  const linhas = dentistasFiltrados.map((dentista)=> {
    return `
    <tr>
      <td>${dentista.nome}</td>
      <td>${dentista.cro}</td>
      <td>${dentista.especialidade}</td>
      <td class="acoes-tabela">
        <button class="botao botao-secundario botao-pequeno" onclick="abrirEdicaoDentista('${dentista.id}')">Editar</button>
        <button class="botao botao-perigo botao-pequeno" onclick="excluirDentistaClick('${dentista.id}')">Excluir</button>
      </td>
    </tr>
  `
  })

  corpoTabela.innerHTML = linhas.join("")
}

// Sempre que o filtro de especialidade mudar, re-renderiza sem buscar de novo no servidor.
document.getElementById("filtro-especialidade-dentista").addEventListener("change", renderizarTabelaDentistas)

// Carrega a tabela assim que a página é aberta.
carregarDentistas();

/*===========MODAL DE CADASTRO/EDIÇÃO=============*/

const modalDentista = document.getElementById("modal-dentista")
const formDentista = document.getElementById("form-dentista")
const tituloModalDentista = document.getElementById("titulo-modal-dentista")

//Limpa o formulário e abre o modal em modo "novo dentista"
function abrirModalNovoDentista(){
  formDentista.reset()
  document.getElementById("dentista-id").value = ''
  tituloModalDentista.textContent = "Novo dentista"
  modalDentista.classList.remove("oculto")
}

//Preenche o formulário com os dados do dentista escolhido e abre o modal em modo "edição"
function abrirEdicaoDentista(id){
  const dentista = dentistasCarregados.find((d)=> String(d.id) === String(id))

  // O nome salvo é "Dr. João..." ou "Dra. João...": separamos o tratamento do restante do nome.
  const tratamento = dentista.nome.startsWith("Dra.") ? "Dra." : "Dr.";
  const nomeSemTratamento = dentista.nome.replace(/^Dra?\.\s*/, "");

  // O CRO salvo é "CRO-SP 12345": separamos a UF do número.
  const partesCro = dentista.cro.match(/^CRO-([A-Z]{2})\s(\d+)$/);
  const uf = partesCro ? partesCro[1] : "SP";
  const numeroCro = partesCro ? partesCro[2] : "";

  document.getElementById("dentista-id").value = dentista.id
  document.getElementById("dentista-tratamento").value = tratamento
  document.getElementById("dentista-nome").value = nomeSemTratamento
  document.getElementById("dentista-cro-uf").value = uf
  document.getElementById("dentista-cro-numero").value = numeroCro
  document.getElementById("dentista-especialidade").value = dentista.especialidade

  tituloModalDentista.textContent = "Editar dentista"
  modalDentista.classList.remove("oculto")
}

// Fecha o modal, usado tanto pelo botão "Cancelar" quanto após salvar com sucesso.
function fecharModalDentista(){
  modalDentista.classList.add("oculto")
}

//Liga o botão "+ Novo Dentista" à abertura do modal em modo criação
document.getElementById("btn-novo-dentista").addEventListener("click", abrirModalNovoDentista)

//Liga o botão "Cancelar" do formulário ao fechamento do modal
document.getElementById("btn-cancelar-dentista").addEventListener("click", fecharModalDentista)

/* ============================================================
   ENVIO DO FORMULÁRIO (criar ou editar dentista)
   ============================================================ */

formDentista.addEventListener("submit", async function (event) {
  event.preventDefault();

  const idDigitado = document.getElementById("dentista-id").value;
  const tratamento = document.getElementById("dentista-tratamento").value;
  const nomeDigitado = document.getElementById("dentista-nome").value.trim();
  const uf = document.getElementById("dentista-cro-uf").value;
  const numeroCro = document.getElementById("dentista-cro-numero").value.trim();
  const especialidade = document.getElementById("dentista-especialidade").value;

  const estaEditando = idDigitado !== "";
  const idSendoEditado = estaEditando ? idDigitado : null;

  // --- Validação: nenhum campo pode ficar vazio ---
  if (nomeDigitado === "" || numeroCro === "") {
    mostrarErro("Preencha todos os campos antes de salvar.");
    return;
  }

  // --- Validação: nome não pode ser só números, precisa ter pelo menos uma letra ---
  if (!/[A-Za-zÀ-ÿ]/.test(nomeDigitado)) {
    mostrarErro("O nome não pode conter apenas números.");
    return;
  }

  // --- Validação: número do CRO precisa ter os 5 dígitos completos ---
  if (numeroCro.length !== 5) {
    mostrarErro("O número do CRO precisa ter 5 dígitos.");
    return;
  }

  // Monta o nome completo (com tratamento) e o CRO completo (com UF) para salvar.
  const nome = `${tratamento} ${nomeDigitado}`;
  const cro = `CRO-${uf} ${numeroCro}`;

  // --- Validação: CRO não pode ser duplicado, ignorando o próprio registro em edição ---
  const croDuplicado = dentistasCarregados.some(
    (d) => d.cro === cro && String(d.id) !== String(idSendoEditado)
  );
  if (croDuplicado) {
    mostrarErro("Já existe um dentista cadastrado com esse CRO.");
    return;
  }

  const dadosDentista = { nome, cro, especialidade };

  try {
    if (estaEditando) {
      await atualizarDentista(idSendoEditado, dadosDentista);
    } else {
      await criarDentista(dadosDentista);
    }
  } catch (erro) {
    mostrarErro(erro.message);
    return;
  }

  fecharModalDentista();
  await carregarDentistas();
  mostrarSucesso("Dentista salvo com sucesso.");
});

/* ============================================================
   EXCLUIR DENTISTA
   ============================================================ */

async function excluirDentistaClick(id) {
  const dentista = dentistasCarregados.find((d) => String(d.id) === String(id));

  // Antes de excluir, verifica se existe consulta "agendada" vinculada a este dentista.
  let consultas;
  try {
    consultas = await buscarConsultas();
  } catch (erro) {
    mostrarErro(erro.message);
    return;
  }

  const temConsultaAgendada = consultas.some(
    (c) => String(c.dentistaId) === String(id) && c.status === "agendada"
  );

  if (temConsultaAgendada) {
    mostrarAviso(
      `Não é possível excluir ${dentista.nome}: existem consultas agendadas vinculadas a este dentista.`
    );
    return;
  }

  const confirmado = await confirmarAcao(`Deseja realmente excluir o dentista ${dentista.nome}?`);
  if (!confirmado) {
    return;
  }

  try {
    await excluirDentista(id);
  } catch (erro) {
    mostrarErro(erro.message);
    return;
  }

  await carregarDentistas();
  mostrarSucesso("Dentista excluído com sucesso.");
}
