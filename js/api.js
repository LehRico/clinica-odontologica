// Endereço base onde o JSON Server está rodando.
// Se você mudar a porta no package.json, precisa mudar aqui também.
const URL_BASE = "http://localhost:3000";

/**
 * Função genérica que faz qualquer chamada HTTP (GET, POST, PUT, PATCH, DELETE)
 * para o JSON Server. Todas as outras funções de API vão usar esta por baixo,
 * assim o tratamento de erro fica escrito em um único lugar.
 *
 * @param {string} endpoint - parte da URL depois da base, ex: "/pacientes" ou "/pacientes/3"
 * @param {string} metodo - "GET", "POST", "PUT", "PATCH" ou "DELETE" (padrão: "GET")
 * @param {object|null} dados - objeto a ser enviado no corpo da requisição (POST/PUT/PATCH)
 */
async function requisitar(endpoint, metodo = "GET", dados = null) {
  // Monta as opções do fetch. Método sempre vai;
  // headers e body só fazem sentido quando estamos enviando dados.
  const opcoes = {
    method: metodo,
  };

  if (dados !== null) {
    opcoes.headers = { "Content-Type": "application/json" };
    opcoes.body = JSON.stringify(dados);
  }

  let resposta;
  try {
    resposta = await fetch(URL_BASE + endpoint, opcoes);
  } catch (erro) {
    // Isso cai aqui quando o servidor está fora do ar (ex: json-server não iniciado).
    throw new Error("Não foi possível se comunicar com o servidor. Verifique se o JSON Server está rodando.");
  }

  if (!resposta.ok) {
    throw new Error(`Erro ao comunicar com o servidor (status ${resposta.status}).`);
  }

  // DELETE geralmente não retorna corpo, então evitamos quebrar tentando ler JSON vazio.
  if (metodo === "DELETE") {
    return null;
  }

  return resposta.json();
}

/* ============================================================
   PACIENTES
   ============================================================ */

// Busca todos os pacientes cadastrados.
async function buscarPacientes() {
  return requisitar("/pacientes");
}

// Cria um novo paciente. `dados` deve conter nome, cpf, telefone, dataNascimento e ativo.
async function criarPaciente(dados) {
  return requisitar("/pacientes", "POST", dados);
}

// Atualiza um paciente existente por completo (troca todos os campos).
async function atualizarPaciente(id, dados) {
  return requisitar(`/pacientes/${id}`, "PUT", dados);
}

/* ============================================================
   DENTISTAS
   ============================================================ */

// Busca todos os dentistas cadastrados.
async function buscarDentistas() {
  return requisitar("/dentistas");
}

// Cria um novo dentista. `dados` deve conter nome, cro e especialidade.
async function criarDentista(dados) {
  return requisitar("/dentistas", "POST", dados);
}

// Atualiza um dentista existente por completo.
async function atualizarDentista(id, dados) {
  return requisitar(`/dentistas/${id}`, "PUT", dados);
}

// Remove um dentista (usado só quando não há consulta "agendada" vinculada a ele).
async function excluirDentista(id) {
  return requisitar(`/dentistas/${id}`, "DELETE");
}

/* ============================================================
   CONSULTAS
   ============================================================ */

// Busca todas as consultas cadastradas.
async function buscarConsultas() {
  return requisitar("/consultas");
}

// Cria uma nova consulta. `dados` deve conter pacienteId, dentistaId, dataHora e status.
async function criarConsulta(dados) {
  return requisitar("/consultas", "POST", dados);
}

// Atualiza uma consulta existente por completo (usado para editar dados ou trocar status).
async function atualizarConsulta(id, dados) {
  return requisitar(`/consultas/${id}`, "PUT", dados);
}

/* ============================================================
   PROCEDIMENTOS
   ============================================================ */

// Busca todos os procedimentos cadastrados (de todas as consultas).
async function buscarProcedimentos() {
  return requisitar("/procedimentos");
}

// Cria um novo procedimento vinculado a uma consulta. `dados` deve conter consultaId, descricao e valor.
async function criarProcedimento(dados) {
  return requisitar("/procedimentos", "POST", dados);
}

// Remove um procedimento (usado ao editar consulta, para sincronizar a lista de procedimentos).
async function excluirProcedimento(id) {
  return requisitar(`/procedimentos/${id}`, "DELETE");
}
